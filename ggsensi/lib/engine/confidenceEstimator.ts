import type { EngineState } from "@/lib/validation/schemas";

export type Grounding = "initial" | "partial" | "tested" | "validated";
/** Heuristic thresholds: three sessions of the same weapon/slider/distance and 50 valid attempts. */
export const TESTED_SESSIONS = 3;
export const TESTED_ATTEMPTS = 50;

export function grounding(state: EngineState): Grounding {
  if (state.validated) return "validated";
  const groups = new Map<string, { n: number; valid: number }>();
  for (const s of state.sessions) {
    const k = `${s.weapon}|${s.component}|${s.distance}`;
    const g = groups.get(k) ?? { n: 0, valid: 0 };
    groups.set(k, { n: g.n + 1, valid: g.valid + s.attempts - s.invalid });
  }
  if ([...groups.values()].some((g) => g.n >= TESTED_SESSIONS && g.valid >= TESTED_ATTEMPTS)) return "tested";
  return state.sessions.length || state.adjustments.length ? "partial" : "initial";
}

/** 95% Wilson score interval for an observed proportion. */
export function wilson(successes: number, n: number): [number, number] {
  if (n === 0) return [0, 1];
  const z = 1.96, p = successes / n, d = 1 + (z * z) / n;
  const mid = p + (z * z) / (2 * n), half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (mid - half) / d), Math.min(1, (mid + half) / d)];
}
