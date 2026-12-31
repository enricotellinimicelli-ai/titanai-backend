import { DEFAULT_COMPONENT, RELEVANCE, fits, getWeapon } from "@/data/weapons";
import {
  COMPONENTS, SCALE_MAX, SCALE_MIN, inputSchema,
  type Adjustment, type BaseSource, type Component, type EngineState, type SensiDraft, type SensiInput, type Values, type WeaponChoice,
} from "@/lib/validation/schemas";

export const ALGORITHM_VERSION = "1.0.0";
export interface Message { key: string; params?: Record<string, string | number> }

export const clamp = (v: number) => Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(v)));
export function mapValues<T>(fn: (c: Component) => T): Record<Component, T> {
  return Object.fromEntries(COMPONENTS.map((c) => [c, fn(c)])) as Record<Component, T>;
}

/**
 * Heuristic starting point for "general", in slider points. Used only when the player has
 * neither a current configuration nor an approved one. Not an official or tested optimum.
 */
export const TIER_GENERAL = { low: 100, medium: 140, high: 175, veryHigh: 190 } as const;
/**
 * Ratio of each slider to "general", taken from the only third-party guide found that is
 * written for the 0–200 scale (175/150/130/110/60/~70). Unverified; see SOURCES.md.
 */
export const COMPONENT_RATIO: Values = { general: 1, redDot: 150 / 175, scope2x: 130 / 175, scope4x: 110 / 175, sniper: 60 / 175, freeLook: 70 / 175 };
/** Acceptable band for an explicit preference; outside it one bounded step is suggested. */
export const PREFERENCE_BAND = { low: [0, 120], medium: [120, 158], high: [158, 183], veryHigh: [183, 200] } as const;
export const PREFERENCE_STEP = 4;
export const PRIORITY_FACTOR = 2;
/** Spread (points) between weapons on one slider from which the player is warned. */
export const CONFLICT_SPREAD = 4;

/** Component the player really uses with a weapon: their choice, else a built-in scope, else the category default. */
export function primaryComponent(w: WeaponChoice): Component {
  const info = getWeapon(w.id);
  // Older saved configurations may pair a weapon with a scope it cannot use.
  return (fits(w.id, w.scope) ? w.scope : null) ?? info.builtIn ?? DEFAULT_COMPONENT[info.category];
}

/** 0..1. The chosen scope counts fully; other sliders of that weapon count half. */
export function relevance(w: WeaponChoice, c: Component): number {
  const { category, builtIn } = getWeapon(w.id);
  const base = RELEVANCE[category][c], scope = fits(w.id, w.scope) ? w.scope : null;
  if (scope === null && builtIn) return c === builtIn ? 1 : c === "general" ? base : 0;
  if (scope === null) return base;
  return c === scope ? 1 : base / 2;
}

/** Priorities as shares that always add up to 1. */
export function normalizedWeights(input: SensiInput): Record<string, number> {
  const raw = input.weapons.map((w) => w.importance * (w.id === input.priority ? PRIORITY_FACTOR : 1));
  const total = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(input.weapons.map((w, i) => [w.id, raw[i]! / total]));
}

/**
 * Drag gain: for a fixed aim movement, finger travel and sensitivity are inversely related,
 * so a short drag starts from a higher tier and a long drag from a lower one.
 */
function heuristicGeneral(input: SensiInput): number {
  const { preference, drag, goal } = input.player;
  if (preference !== "auto") return TIER_GENERAL[preference];
  if (drag === "short" || (drag !== "long" && goal === "shortDrag")) return TIER_GENERAL.high;
  if (drag === "long" || goal === "longDrag") return TIER_GENERAL.medium;
  return Math.round((TIER_GENERAL.medium + TIER_GENERAL.high) / 2);
}

/** Chooses S_base: current settings, then an approved past config, then the heuristic. */
export function createState(draft: SensiDraft, approved: Values | null = null): EngineState {
  const input = inputSchema.parse(draft);
  const known = input.current ?? approved;
  const source: BaseSource = input.current ? "current" : approved ? "history" : "heuristic";
  const g = heuristicGeneral(input);
  const base = mapValues((c) => (known ? known[c] : clamp(g * COMPONENT_RATIO[c])));
  return { input, base, sources: mapValues(() => source), adjustments: [], sessions: [], validated: false };
}

/** Only "general" moves, by at most PREFERENCE_STEP, and only when the base came from the player. */
function preferenceAdjustment(state: EngineState, c: Component): number {
  const p = state.input.player.preference;
  // A heuristic base already encodes the preference; test evidence outranks it.
  if (c !== "general" || p === "auto" || state.sources[c] !== "current" || state.adjustments.some((a) => a.component === c)) return 0;
  const [lo, hi] = PREFERENCE_BAND[p];
  if (state.base[c] < lo) return Math.min(PREFERENCE_STEP, lo - state.base[c]);
  if (state.base[c] > hi) return -Math.min(PREFERENCE_STEP, state.base[c] - hi);
  return 0;
}

function deltaFor(adjustments: Adjustment[], weapon: string | null, c: Component): number | null {
  const hits = adjustments.filter((a) => a.weapon === weapon && a.component === c);
  return hits.length ? hits.reduce((s, a) => s + a.delta, 0) : null;
}

export interface Conflict { component: Component; options: { weapon: string; value: number }[] }
export interface EngineResult {
  algorithm: string;
  values: Values;
  perWeapon: { weapon: string; weight: number; primary: Component; values: Values }[];
  conflicts: Conflict[];
  explanations: Record<Component, Message[]>;
}

/** Pure function: identical state in, identical result out. */
export function compute(state: EngineState): EngineResult {
  const { input } = state;
  const weights = normalizedWeights(input);
  const shared = mapValues((c) => state.base[c] + preferenceAdjustment(state, c) + (deltaFor(state.adjustments, null, c) ?? 0));

  const perWeapon = input.weapons.map((w) => ({
    weapon: w.id, weight: weights[w.id]!, primary: primaryComponent(w),
    values: mapValues((c) => clamp(shared[c] + (deltaFor(state.adjustments, w.id, c) ?? 0))),
  }));

  const conflicts: Conflict[] = [];
  const combined = mapValues((c) => {
    // Weapons nobody complained about carry no evidence, so they must not dilute a correction.
    // A weapon reported as good has an explicit zero adjustment and does count.
    const evidence = input.weapons.filter((w) => deltaFor(state.adjustments, w.id, c) !== null && relevance(w, c) > 0);
    if (!evidence.length) return clamp(shared[c]);
    let num = 0, den = 0;
    for (const w of evidence) {
      const k = weights[w.id]! * relevance(w, c);
      num += k * (shared[c] + deltaFor(state.adjustments, w.id, c)!);
      den += k;
    }
    const options = evidence.map((w) => ({ weapon: w.id, value: clamp(shared[c] + deltaFor(state.adjustments, w.id, c)!) }));
    const vs = options.map((o) => o.value);
    if (Math.max(...vs) - Math.min(...vs) >= CONFLICT_SPREAD) conflicts.push({ component: c, options });
    return den > 0 ? clamp(num / den) : clamp(shared[c]);
  });

  const values = input.calcMode === "combined" ? combined : perWeapon.find((p) => p.weapon === input.priority)!.values;

  const explanations = mapValues((c) => {
    const out: Message[] = [{ key: `why.base.${state.sources[c]}`, params: { value: state.base[c] } }];
    const pref = preferenceAdjustment(state, c);
    if (pref) out.push({ key: "why.preference", params: { delta: signed(pref) } });
    const relevant = state.adjustments.filter((a) => a.component === c && a.delta !== 0);
    if (relevant.length) out.push({ key: "why.tests", params: { count: relevant.length, delta: signed(values[c] - clamp(state.base[c] + pref)) } });
    else out.push({ key: "why.noEvidence" });
    if (c === "freeLook") out.push({ key: "why.freeLook" });
    else {
      const users = input.weapons.filter((w) => primaryComponent(w) === c).map((w) => getWeapon(w.id).name);
      out.push(users.length ? { key: "why.usedBy", params: { weapons: users.join(", ") } } : { key: "why.unusedNow" });
    }
    return out;
  });

  return { algorithm: ALGORITHM_VERSION, values, perWeapon, conflicts: input.calcMode === "combined" ? conflicts : [], explanations };
}
export const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** A hand-typed value becomes the new base and discards older corrections of that slider. */
export function setManual(state: EngineState, c: Component, value: number): EngineState {
  return {
    ...state,
    base: { ...state.base, [c]: clamp(value) },
    sources: { ...state.sources, [c]: "manual" },
    adjustments: state.adjustments.filter((a) => a.component !== c),
    validated: false,
  };
}
export function applyAdjustments(state: EngineState, adjustments: Adjustment[]): EngineState {
  return { ...state, adjustments: [...state.adjustments, ...adjustments], validated: false };
}
