import { sessionSchema, type Adjustment, type Component, type EngineState, type Session } from "@/lib/validation/schemas";
import { wilson } from "./confidenceEstimator";
import type { Message } from "./sensitivityEngine";

/** All thresholds are project heuristics pending experimental validation (METHODOLOGY.md). */
export const MIN_VALID = 8;
export const MAX_STEP = 8;
const DEAD_ZONE = 0.2;
const GOOD_RATE = 0.6;
const WORSE_BY = 0.15;

export interface SessionStats {
  valid: number; headRate: number; headInterval: [number, number];
  /** (below − above) / valid. Positive = short of the head. */
  verticalError: number;
  /** Standard deviation of the vertical outcome coded −1/0/+1. */
  dispersion: number;
  lateralRate: number;
}
export function sessionStats(s: Session): SessionStats {
  const valid = s.attempts - s.invalid;
  if (valid === 0) return { valid, headRate: 0, headInterval: [0, 1], verticalError: 0, dispersion: 0, lateralRate: 0 };
  const e = (s.below - s.above) / valid;
  return {
    valid, headRate: s.head / valid, headInterval: wilson(s.head, valid), verticalError: e,
    dispersion: Math.sqrt(Math.max(0, (s.below + s.above) / valid - e * e)), lateralRate: s.lateral / valid,
  };
}

export const hasPerformanceProblem = (state: EngineState) =>
  state.input.device.stability.some((x) => x === "stutter" || x === "delay");

/** Non-zero corrections for one weapon+slider, oldest first. */
export function pastDeltas(adjustments: Adjustment[], weapon: string | null, c: Component): number[] {
  return adjustments.filter((a) => a.weapon === weapon && a.component === c && a.delta !== 0).map((a) => a.delta);
}
/** True when the next move would be the third change of direction in a row. */
export function isOscillating(past: number[], direction: number): boolean {
  const [a, b] = past.slice(-2);
  return a !== undefined && b !== undefined && Math.sign(a) !== Math.sign(b) && Math.sign(b) !== direction;
}

export type CalibrationOutcome = "adjust" | "keep" | "stop" | "revert";
export interface CalibrationDecision {
  outcome: CalibrationOutcome; stats: SessionStats; adjustment: Adjustment | null; reasons: Message[]; revertTo: number | null;
}

/** Decides one bounded move from a session. `state` must not yet contain the session. */
export function decide(state: EngineState, raw: Session): CalibrationDecision {
  const s = sessionSchema.parse(raw);
  const stats = sessionStats(s);
  const end = (outcome: CalibrationOutcome, key: string, revertTo: number | null = null): CalibrationDecision =>
    ({ outcome, stats, adjustment: null, reasons: [{ key: `cal.${key}` }], revertTo });

  if (stats.valid < MIN_VALID) return end("stop", "insufficient");
  if (hasPerformanceProblem(state)) return end("stop", "performance");

  const comparable = state.sessions.filter((x) => x.weapon === s.weapon && x.component === s.component && x.distance === s.distance && x.attempts - x.invalid >= MIN_VALID);
  const best = comparable.reduce<Session | null>((b, x) => (!b || sessionStats(x).headRate > sessionStats(b).headRate ? x : b), null);
  if (best && best.value !== s.value && sessionStats(best).headRate - stats.headRate >= WORSE_BY) return end("revert", "revert", best.value);

  const below = s.below / stats.valid, above = s.above / stats.valid;
  if (below >= 0.25 && above >= 0.25) return end("stop", "inconsistent");
  if (stats.lateralRate >= 0.4) return end("stop", "lateral");
  if (Math.abs(stats.verticalError) < DEAD_ZONE) return end("keep", stats.headRate >= GOOD_RATE ? "keepGood" : "keepCentered");

  // Two distances pulling the same slider in opposite directions cannot be solved by one number.
  const direction = Math.sign(stats.verticalError);
  const otherDistance = state.sessions.findLast((x) => x.weapon === s.weapon && x.component === s.component && x.distance !== s.distance && x.value === s.value && x.attempts - x.invalid >= MIN_VALID);
  if (otherDistance) {
    const e = sessionStats(otherDistance).verticalError;
    if (Math.abs(e) >= DEAD_ZONE && Math.sign(e) !== direction) return end("stop", "distanceConflict");
  }
  const past = pastDeltas(state.adjustments, s.weapon, s.component);
  if (isOscillating(past, direction)) return end("stop", "oscillation");

  const e = Math.abs(stats.verticalError);
  let step = e < 0.4 ? 2 : e < 0.7 ? 5 : MAX_STEP;
  const reasons: Message[] = [{ key: direction > 0 ? "cal.below" : "cal.above" }];
  if (stats.valid < 18) { step /= 2; reasons.push({ key: "cal.smallSample" }); }
  const previous = comparable.at(-1);
  if (previous && stats.headRate > sessionStats(previous).headRate) { step /= 2; reasons.push({ key: "cal.improving" }); }
  if (stats.headRate >= GOOD_RATE) { step /= 2; reasons.push({ key: "cal.nearGood" }); }
  const last = past.at(-1);
  if (last !== undefined && Math.sign(last) !== direction) { step /= 2; reasons.push({ key: "cal.changedDirection" }); }
  const delta = direction * Math.max(1, Math.round(step));
  return { outcome: "adjust", stats, reasons, revertTo: null, adjustment: { weapon: s.weapon, component: s.component, delta, origin: "session" } };
}
