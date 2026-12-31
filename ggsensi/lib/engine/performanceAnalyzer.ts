import type { SensiInput } from "@/lib/validation/schemas";
import type { Message } from "./sensitivityEngine";

export const PERF_PROFILES = ["max", "balanced", "quality", "battery"] as const;
export type PerfProfile = (typeof PERF_PROFILES)[number];

/** Qualitative advice only. Hardware never changes a sensitivity number. */
export function analyzePerformance(d: SensiInput["device"]): { profile: PerfProfile; notes: Message[] } {
  const notes: Message[] = [];
  const bad = d.stability.includes("stutter") || d.stability.includes("delay");
  if (d.stability.includes("stutter")) notes.push({ key: "perf.stutter" });
  if (d.stability.includes("drops")) notes.push({ key: "perf.drops" });
  if (d.stability.includes("heat")) notes.push({ key: "perf.heat" });
  if (d.stability.includes("delay")) notes.push({ key: "perf.delay" });
  if (d.fps !== null && d.refreshHz !== null && d.fps > d.refreshHz) notes.push({ key: "perf.fpsAboveHz", params: { fps: d.fps, hz: d.refreshHz } });
  if (d.ramGb !== null && d.ramGb <= 4) notes.push({ key: "perf.lowRam" });
  if (!notes.length) notes.push({ key: d.stability.includes("stable") ? "perf.stable" : "perf.unknown" });
  const profile = bad || d.stability.includes("drops") ? "max" : d.stability.includes("heat") ? "battery" : "balanced";
  return { profile, notes };
}
