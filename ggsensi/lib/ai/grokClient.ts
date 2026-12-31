import "server-only";
import { positiveInt } from "@/lib/limits/request";
import { usageStore } from "@/lib/limits/store";

/** Server-side client for the Responses API (POST /responses), as served by xAI (Grok) and by Groq. */
export type ProviderId = "xai" | "groq";
interface Provider { url: string; defaultModel: string; toolsWithSchema: boolean; reasoningIsCapped: boolean }
const PROVIDERS: Record<ProviderId, Provider> = {
  xai: { url: "https://api.grok.com/v1", defaultModel: "", toolsWithSchema: true, reasoningIsCapped: false },
  // Groq answers 400 when tools and a JSON schema are sent together (checked live on 2026-12-31).
  groq: { url: "https://api.groq.com/openai/v1", defaultModel: "openai/gpt-oss-120b", toolsWithSchema: false, reasoningIsCapped: true },
};
const envOf = (p: ProviderId, name: string) => process.env[`${p.toUpperCase()}_${name}`]?.trim() || "";
/** AI_PROVIDER decides when both keys are set; otherwise the provider that has a key is used. */
/** Named in the privacy page: exactly who receives the data. */
export const PROVIDER_COMPANY: Record<ProviderId, string> = { groq: "Groq", xai: "xAI (Grok)" };
export function aiProvider(): ProviderId {
  const chosen = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (chosen === "xai" || chosen === "groq") return chosen;
  return !envOf("xai", "API_KEY") && envOf("groq", "API_KEY") ? "groq" : "xai";
}
export type GrokErrorCode =
  | "disabled" | "not_configured" | "auth" | "no_credits" | "rate_limited" | "model" | "timeout"
  | "unavailable" | "truncated" | "invalid_response" | "budget";
export class GrokError extends Error { constructor(public code: GrokErrorCode, detail = "") { super(detail || code); } }

export interface GrokConfig {
  provider: ProviderId; toolsWithSchema: boolean; key: string; model: string; baseUrl: string; maxOutputTokens: number; timeoutMs: number;
  dailyLimit: number; budgetUsd: number; price: { input: number; output: number }; effort: string | null;
}
/**
 * USD per million tokens for prompts under 200k, from docs.grok.com/developers/models on 2026-12-31.
 * Unlisted models use FALLBACK_PRICE, deliberately high so the budget errs on stopping early.
 */
export const PRICES: Record<string, { input: number; output: number }> = {
  "grok-4.7": { input: 2, output: 6 },
  "grok-4.6": { input: 2, output: 6 },
  "grok-4.5": { input: 2, output: 6 },
  "grok-4.3": { input: 1.25, output: 2.5 },
  "grok-4.20-0309-non-reasoning": { input: 1.25, output: 2.5 },
  "grok-4.20-0309-reasoning": { input: 1.25, output: 2.5 },
  // Paid rates returned by Groq's /models on 2026-12-31. Its free plan charges nothing.
  "openai/gpt-oss-120b": { input: 0.33, output: 0.71 },
};
/** max_output_tokens does not cap reasoning tokens, so reasoning models reserve a margin. */
const REASONING_MARGIN = 4;
const reasons = (model: string, effort: string | null) => !model.includes("non-reasoning") && effort !== "none";
/** 10^10 ticks = 1 USD (Responses API reference). */
const TICKS_PER_USD = 1e10;
const FALLBACK_PRICE = { input: 4, output: 12 };
const positive = (v: string | undefined, d: number) => { const n = Number(v); return v?.trim() && Number.isFinite(n) && n >= 0 ? n : d; };

export function grokStatus(): "ready" | "disabled" | "not_configured" {
  if (process.env.AI_ENABLED?.trim().toLowerCase() === "false") return "disabled";
  const p = aiProvider();
  return envOf(p, "API_KEY") && (envOf(p, "MODEL") || PROVIDERS[p].defaultModel) ? "ready" : "not_configured";
}
export function grokConfig(): GrokConfig {
  const status = grokStatus();
  if (status !== "ready") throw new GrokError(status);
  const provider = aiProvider(), info = PROVIDERS[provider];
  const model = envOf(provider, "MODEL") || info.defaultModel;
  const known = PRICES[model] ?? FALLBACK_PRICE;
  return {
    provider, toolsWithSchema: info.toolsWithSchema, key: envOf(provider, "API_KEY"), model,
    baseUrl: (envOf(provider, "BASE_URL") || info.url).replace(/\/$/, ""),
    maxOutputTokens: positiveInt(process.env.AI_MAX_OUTPUT_TOKENS, 1000),
    timeoutMs: positiveInt(process.env.AI_TIMEOUT_MS, 20_000),
    dailyLimit: positiveInt(process.env.AI_DAILY_LIMIT, 10),
    budgetUsd: positive(process.env.AI_MONTHLY_BUDGET_USD, 5),
    price: { input: positive(process.env.AI_PRICE_INPUT_PER_MTOK, known.input), output: positive(process.env.AI_PRICE_OUTPUT_PER_MTOK, known.output) },
    effort: envOf(provider, "REASONING_EFFORT") || (model.startsWith("openai/gpt-oss") ? "low" : null),
  };
}

export interface FunctionTool { type: "function"; name: string; description: string; parameters: Record<string, unknown> }
export interface FunctionCall { callId: string; name: string; arguments: string }
export type InputItem = Record<string, unknown>;
export interface GrokRequest {
  input: InputItem[]; schema?: { name: string; schema: Record<string, unknown> };
  tools?: FunctionTool[]; signal?: AbortSignal;
}
export interface GrokReply { text: string; calls: FunctionCall[]; items: InputItem[] }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function httpError(provider: ProviderId, status: number, body: string): GrokError {
  // The body can echo request data, so it only selects a code and is never forwarded.
  // Groq's limit messages mention billing, but they only mean "wait".
  if (provider === "groq" && (status === 413 || status === 429)) return new GrokError("rate_limited");
  if (/credit|billing|spending limit|insufficient/i.test(body) && [402, 403, 429].includes(status)) return new GrokError("no_credits");
  // A wrong key is answered with 400 "Incorrect API key provided" (checked live).
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(body))) return new GrokError("auth");
  if (status === 429) return new GrokError("rate_limited");
  if (status === 400 && /tool_use_failed|json_validate_failed/.test(body)) return new GrokError("invalid_response");
  if (status === 404) return new GrokError("model", `HTTP ${status}`);
  return new GrokError("unavailable", `HTTP ${status}`);
}

export async function callGrok(cfg: GrokConfig, req: GrokRequest): Promise<GrokReply> {
  const body = JSON.stringify({
    model: cfg.model, input: req.input, max_output_tokens: cfg.maxOutputTokens, store: false,
    ...(req.schema ? { text: { format: { type: "json_schema", name: req.schema.name, schema: req.schema.schema, strict: true } } } : {}),
    ...(req.tools?.length ? { tools: req.tools } : {}),
    ...(cfg.effort ? { reasoning: { effort: cfg.effort } } : {}),
  });
  // Estimate: about 3 bytes per token, plus the output allowance.
  const cost = (i: number, o: number) => (i * cfg.price.input + o * cfg.price.output) / 1e6;
  const reserved = cost(Math.ceil(Buffer.byteLength(body) / 3), cfg.maxOutputTokens * (!PROVIDERS[cfg.provider].reasoningIsCapped && reasons(cfg.model, cfg.effort) ? REASONING_MARGIN : 1));
  const store = usageStore();
  if (!(await store.reserve(reserved, cfg.budgetUsd))) throw new GrokError("budget");

  let sent = false; // whether the provider may have billed this call
  try {
    for (let attempt = 0; ; attempt++) {
      const timeout = AbortSignal.timeout(cfg.timeoutMs);
      let res: Response;
      try {
        sent = true;
        res = await fetch(`${cfg.baseUrl}/responses`, {
          method: "POST", body, cache: "no-store",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
          signal: req.signal ? AbortSignal.any([timeout, req.signal]) : timeout,
        });
      } catch (e) {
        if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) throw new GrokError("timeout");
        sent = false;
        throw new GrokError("unavailable");
      }
      if (!res.ok) {
        sent = false;
        const err = httpError(cfg.provider, res.status, (await res.text().catch(() => "")).slice(0, 2000));
        const wait = Number(res.headers.get("retry-after") ?? 1);
        if (attempt === 0 && (res.status === 429 || res.status >= 500) && err.code !== "no_credits" && wait <= 3) { await sleep(Math.max(0.3, wait) * 1000); continue; }
        throw err;
      }
      const json = (await res.json().catch((e: unknown) => {
        throw new GrokError(e instanceof Error && e.name === "TimeoutError" ? "timeout" : "invalid_response");
      })) as Record<string, unknown>;
      const usage = json.usage as { input_tokens?: number; output_tokens?: number; cost_in_usd_ticks?: number | null } | undefined;
      if (typeof usage?.cost_in_usd_ticks === "number") await store.settle(usage.cost_in_usd_ticks / TICKS_PER_USD - reserved);
      else if (typeof usage?.input_tokens === "number" && typeof usage.output_tokens === "number") {
        await store.settle(cost(usage.input_tokens, usage.output_tokens) - reserved);
      }
      return parseReply(json);
    }
  } finally {
    if (!sent) await store.settle(-reserved);
  }
}

function parseReply(json: Record<string, unknown>): GrokReply {
  if (json.status === "incomplete") throw new GrokError("truncated");
  if (!Array.isArray(json.output)) throw new GrokError("invalid_response");
  const items = json.output as InputItem[];
  const calls: FunctionCall[] = [];
  let text = "";
  for (const it of items) {
    if (it.type === "function_call") calls.push({ callId: String(it.call_id), name: String(it.name), arguments: String(it.arguments) });
    if (it.type === "message" && Array.isArray(it.content)) for (const c of it.content as InputItem[]) if (c.type === "output_text") text += String(c.text);
  }
  return { text, calls, items };
}
