"use client";
import { useEffect, useState } from "react";
import type { ChatResult } from "./grokAnalyzer";
import type { AnalysisOutput } from "./grokValidator";
import type { Proposal } from "@/lib/engine/recommendationEngine";
import type { Issue } from "@/lib/validation/schemas";
import { useOnline } from "@/lib/storage/local";

export interface AiStatus { status: "loading" | "ready" | "disabled" | "not_configured" | "unavailable"; remaining: number; limit?: number; provider?: "xai" | "groq" }
/** Company named wherever the player authorises sending data. */
export const providerName = (p: "xai" | "groq") => (p === "groq" ? "Groq" : "xAI (Grok)");
/** `ready` means a key and model are set; the first real call confirms they work. */
export function useAi() {
  const online = useOnline();
  const [s, set] = useState<AiStatus>({ status: "loading", remaining: 0 });
  useEffect(() => {
    let on = true;
    fetch("/api/ai/status", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ status: "unavailable", remaining: 0 })).then((v: AiStatus) => { if (on) set(v); });
    return () => { on = false; };
  }, [online]);
  return { ...s, ready: online && s.status === "ready" && s.remaining > 0, setRemaining: (remaining: number) => set((v) => ({ ...v, remaining })) };
}
interface Results { chat: ChatResult; analyze: AnalysisOutput; recalibrate: { issues: Issue[]; proposal: Proposal } }
export class AiError extends Error {}
export async function askGrok<K extends keyof Results>(route: K, body: object): Promise<{ result: Results[K]; remaining: number }> {
  let res: Response;
  try { res = await fetch(`/api/ai/${route}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ consent: true, ...body }) }); }
  catch { throw new AiError("unavailable"); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new AiError(json.error ?? "unavailable");
  return json;
}
