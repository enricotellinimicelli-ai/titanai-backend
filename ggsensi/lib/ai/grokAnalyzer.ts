import "server-only";
import { createHash } from "node:crypto";
import { proposeFromIssues, type Proposal } from "@/lib/engine/recommendationEngine";
import type { Issue } from "@/lib/validation/schemas";
import { GrokError, aiProvider, callGrok, grokConfig, type FunctionTool, type InputItem } from "./grokClient";
import { PROMPT_VERSION, analyzePrompt, chatPrompt, compactContext, explain, extractPrompt, playerMessage } from "./grokPrompts";
import {
  analysisOutput, chatOutput, issuesOutput, jsonSchema, parseOutput, ungroundedNumbers,
  type AnalysisOutput, type AnalyzeRequest, type ChatRequest, type RecalibrateRequest,
} from "./grokValidator";

const system = (content: string): InputItem => ({ role: "system", content });
const user = (content: string): InputItem => ({ role: "user", content });

const simulateTool: FunctionTool = {
  type: "function", name: "simulate_adjustment",
  description: "Runs the deterministic sensitivity engine for the reported issues and returns the exact before/after values, notices and conflicts.",
  parameters: jsonSchema(issuesOutput),
};
const MAX_ROUNDS = 3;
/** Small models sometimes emit stubs such as "Qual ?". */
const complete = (q: string) => (q.match(/\p{L}+/gu)?.length ?? 0) >= 2;

export interface ChatResult {
  /** null when the model's text contained numbers the engine did not produce. */
  reply: string | null; questions: string[]; proposal: Proposal | null; issues: Issue[];
}
export async function chat(req: ChatRequest): Promise<ChatResult> {
  const cfg = grokConfig();
  const signal = AbortSignal.timeout(cfg.timeoutMs * 2);
  const input: InputItem[] = [
    system(chatPrompt(req.locale, req.state)),
    ...req.history.map((h) => (h.role === "user" ? user(playerMessage(h.text)) : { role: "assistant", content: h.text })),
    user(playerMessage(req.message)),
  ];
  let proposal: Proposal | null = null, issues: Issue[] = [];
  // Without tools + schema in one call: one round to use the tool, one to write the answer.
  const rounds = cfg.toolsWithSchema ? MAX_ROUNDS : 2;
  const schema = { name: "chat_reply", schema: jsonSchema(chatOutput) };
  for (let round = 0; round < rounds; round++) {
    // The last round has no tools, which forces a final answer.
    const tools = req.state && round < rounds - 1 ? [simulateTool] : [];
    const r = await callGrok(cfg, { input, tools, signal, schema: tools.length && !cfg.toolsWithSchema ? undefined : schema });
    if (!r.calls.length) {
      const free = tools.length > 0 && !cfg.toolsWithSchema;
      const out = parseOutput(chatOutput, r.text) ?? (free && r.text.trim() ? { reply: r.text.trim(), questions: [] } : null);
      if (!out) throw new GrokError("invalid_response");
      const sources = [req.state ? compactContext(req.state, req.locale) : {}, proposal ?? {}, req.message, ...req.history.filter((h) => h.role === "user").map((h) => h.text)];
      const grounded = !ungroundedNumbers([out.reply, ...out.questions].join("\n"), sources).length;
      return { reply: grounded ? out.reply.slice(0, 1500) : null, questions: grounded ? out.questions.filter(complete).slice(0, 3) : [], proposal, issues };
    }
    input.push(...r.items);
    for (const c of r.calls) {
      const args = c.name === simulateTool.name ? parseOutput(issuesOutput, c.arguments) : null;
      let output: unknown = { error: "invalid arguments" };
      if (args && req.state) {
        issues = args.issues.slice(0, 10);
        proposal = proposeFromIssues(req.state, issues);
        output = { changes: proposal.changes, notices: explain(proposal.notices, req.locale), conflicts: proposal.conflicts, needsData: proposal.needsData };
      }
      input.push({ type: "function_call_output", call_id: c.callId, output: JSON.stringify(output) });
    }
  }
  throw new GrokError("invalid_response");
}

/** The model only reads the sentence; every number comes from the engine. */
export async function recalibrate(req: RecalibrateRequest): Promise<{ issues: Issue[]; proposal: Proposal }> {
  const r = await callGrok(grokConfig(), {
    input: [system(extractPrompt(req.locale, req.state)), user(playerMessage(req.text))],
    schema: { name: "issues", schema: jsonSchema(issuesOutput) },
  });
  const out = parseOutput(issuesOutput, r.text);
  if (!out) throw new GrokError("invalid_response");
  const issues = out.issues.slice(0, 10);
  return { issues, proposal: proposeFromIssues(req.state, issues) };
}

export async function analyze(req: AnalyzeRequest): Promise<AnalysisOutput> {
  const r = await callGrok(grokConfig(), {
    input: [system(analyzePrompt(req.locale, req.state)), user("Analyse my profile.")],
    schema: { name: "analysis", schema: jsonSchema(analysisOutput) },
  });
  const out = parseOutput(analysisOutput, r.text);
  if (!out) throw new GrokError("invalid_response");
  const ctx = [compactContext(req.state, req.locale)];
  const safe = (t: string) => (ungroundedNumbers(t, ctx).length ? "" : t.slice(0, 600));
  const selected = new Set(req.state.input.weapons.map((w) => w.id));
  const clean: AnalysisOutput = {
    summary: safe(out.summary), history: safe(out.history), dpi: safe(out.dpi), hud: safe(out.hud), nextTest: safe(out.nextTest),
    weapons: out.weapons.map((w) => ({ ...w, observation: safe(w.observation) })).filter((w) => w.observation && selected.has(w.weapon)),
    training: out.training.map(safe).filter(Boolean).slice(0, 5),
  };
  if (!clean.summary && !clean.weapons.length) throw new GrokError("invalid_response");
  return clean;
}

/** Identical requests share one paid call, both while in flight and for a while after. */
const TTL_MS = 6 * 3600_000, MAX_ENTRIES = 300;
const cache = new Map<string, { at: number; value: Promise<unknown> }>();
export function cacheKey(kind: string, payload: unknown): string {
  return createHash("sha256").update(JSON.stringify([kind, PROMPT_VERSION, aiProvider(), grokConfig().model, payload])).digest("hex");
}
export function cached<T>(key: string): Promise<T> | null {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < TTL_MS ? (hit.value as Promise<T>) : null;
}
export function remember<T>(key: string, run: () => Promise<T>): Promise<T> {
  const value = run();
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  return value;
}
