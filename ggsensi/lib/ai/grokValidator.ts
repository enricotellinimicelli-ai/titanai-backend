import { z } from "zod";
import { WEAPONS } from "@/data/weapons";
import { issueSchema, sessionSchema, stateSchema } from "@/lib/validation/schemas";

/** Requests accepted by the /api/ai routes. */
const locale = z.enum(["pt-BR", "en", "es"]);
const common = { consent: z.literal(true), locale, state: stateSchema };
export const chatRequest = z.object({
  ...common, state: stateSchema.nullable(),
  message: z.string().trim().min(1).max(600),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1500) })).max(6).default([]),
});
export const recalibrateRequest = z.object({ ...common, text: z.string().trim().min(3).max(600) });
export const analyzeRequest = z.object(common);
export type ChatRequest = z.infer<typeof chatRequest>;
export type AnalyzeRequest = z.infer<typeof analyzeRequest>;
export type RecalibrateRequest = z.infer<typeof recalibrateRequest>;
export { sessionSchema };

/** What Grok must answer. Length limits are enforced here, not in the schema sent to xAI. */
export const issuesOutput = z.object({ issues: z.array(issueSchema) });
export const chatOutput = z.object({ reply: z.string(), questions: z.array(z.string()) });
export const analysisOutput = z.object({
  summary: z.string(),
  weapons: z.array(z.object({ weapon: issueSchema.shape.weapon.unwrap(), observation: z.string() })),
  history: z.string(), dpi: z.string(), hud: z.string(), training: z.array(z.string()), nextTest: z.string(),
});
export type AnalysisOutput = z.infer<typeof analysisOutput>;

export function jsonSchema(s: z.ZodType): Record<string, unknown> {
  const { $schema: _omit, ...rest } = z.toJSONSchema(s) as Record<string, unknown>;
  void _omit;
  return rest;
}
export function parseOutput<T>(schema: z.ZodType<T>, text: string): T | null {
  try { const r = schema.safeParse(JSON.parse(text)); return r.success ? r.data : null; } catch { return null; }
}

const names = new RegExp(WEAPONS.flatMap((w) => [w.name, w.id]).map((n) => n.replace("-", "[- ]?")).join("|"), "gi");
/** Drops weapon names and scope labels, whose digits are not recommendations. */
export const numbersIn = (text: string): number[] =>
  [...text.replace(names, " ").replace(/\b[24]\s?x\b/gi, " ").matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(",", ".")));
/** Counts and standard session sizes that need no source. */
const FREE = (n: number) => n <= 10 || n === 20 || n === 30 || n === 200;

/** Numbers in `text` that appear in none of the sources, i.e. that the model made up. */
export function ungroundedNumbers(text: string, sources: unknown[]): number[] {
  const known = new Set(sources.flatMap((s) => (typeof s === "string" ? numbersIn(s) : [...JSON.stringify(s).matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])))));
  return numbersIn(text).filter((n) => !FREE(n) && !known.has(n));
}
