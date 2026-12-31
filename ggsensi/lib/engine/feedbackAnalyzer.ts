import { WEAPONS, fits } from "@/data/weapons";
import type { Adjustment, Component, EngineState, Issue, Problem } from "@/lib/validation/schemas";
import { hasPerformanceProblem, isOscillating, pastDeltas } from "./calibrationEngine";
import { primaryComponent, type Message } from "./sensitivityEngine";

export const normalizeText = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-_]/g, " ").replace(/[ \t]+/g, " ").trim();

const weaponPatterns = WEAPONS.map((w) => ({
  id: w.id,
  re: new RegExp(`\\b(${[normalizeText(w.name), w.id, ...w.aliases].map((a) => a.replace(/ /g, "\\s?")).join("|")})\\b`),
}));

const scopePatterns: [Component, RegExp][] = [
  ["scope2x", /\b(2x|mira 2|scope 2)\b/],
  ["scope4x", /\b(4x|mira 4|scope 4)\b/],
  ["redDot", /\b(ponto vermelho|red dot|punto rojo)\b/],
  ["sniper", /\b(mira (awm|sniper|de sniper)|sniper scope)\b/],
  ["freeLook", /\b(olhadinha|free look|vista libre|look around)\b/],
  ["general", /\b(geral|sem mira|mira fechada|hip ?fire|general|sin mira)\b/],
];

/** Ordered: first match in a segment wins. pt / en / es after accent removal. */
const problemPatterns: [Problem, RegExp][] = [
  ["tooSlow", /\b(nao (sobe|esta subindo|puxa)|(sobe|subindo) (muito )?(devagar|pouco|lent)\w*|lent[ao]|devagar|too slow|no sube|sube (muy )?(lento|poco))\b/],
  ["good", /\b(nao (passa|gruda|treme) mais|no longer (shakes|overshoots))\b/],
  ["overshoot", /\b(pass(a|ando|am|ou)( muito)?( direto)?( d[ao]| por cima d[ao])? cabeca|por cima d[ao] cabeca|acima d[ao] cabeca|ultrapass\w*|(sobe|sobem|subindo)( rapido)? demais|over ?shoot\w*|(over|above|past) the head|(se )?pasa de la cabeza|(encima|arriba) de la cabeza|sube demasiado|(sobe|sobem|subindo) (muito|mt|mto)|(indo|vai|vao|foi|fica|ficando|sobe|subindo|puxa|puxando) ((muito|mt|mto|la|direto|toda?) )?(pra|para|em) cima|(muito|mt|mto) alt[ao]|(goes|going|aims?|shoots?) (too|way too) (high|far up)|(va|yendo|queda) (muy |mucho )?(hacia |para )?arriba)\b/],
  ["tooFast", /\b(rapid[ao]( demais)?|muito rapid[ao]|too fast|muy rapid[ao])\b/],
  ["undershoot", /\b(peito|chest|pecho|barriga|corpo|body|abaixo da cabeca|below the head|debajo de la cabeza|embaixo|(muito|mt|mto) baix[ao]|(indo|vai|vao|foi|fica|ficando|puxa|puxando) ((muito|mt|mto|la) )?(pra|para|em) baixo|too low|(va|yendo|queda) (muy |mucho )?(hacia |para )?abajo)\b/],
  ["neck", /\b(pescoco|neck|cuello)\b/],
  ["shaky", /\b(trem\w+|shak\w+|tiembla|temblando)\b/],
  ["heavy", /\b(pesad[ao]s?|heavy)\b/],
  ["light", /\b(lev(e|es)|solta|liger[ao]|too light)\b/],
  ["burst", /\b(rajadas?|recuo|recoil|spray|rafagas?|retroceso)\b/],
  ["missFar", /\b(longe|distante|far|long range|lejos)\b/],
  ["missClose", /\b(perto|close|near|cerca)\b/],
  ["scopedBad", /\b(abro a mira|mira aberta|when i (aim|scope)|abro la mira)\b/],
  ["weaponBad", /\b(ruim|horrivel|pessim[ao]|bad|terrible|mal[ao]?)\b/],
];
const goodPattern = /\b(bo[am]s?|otim[ao]|perfeit[ao]|perfect[ao]|good|great|perfect|fine|buen[ao]|bien|excelente|certinh[ao])\b/;
// Bare "no" is Portuguese for "in the" ("no peito"), so it only negates before a Spanish verb.
const negation = /\b((nao|not|nunca|never|sem|isn'?t|doesn'?t)\s+(\w+\s+){0,2}|no\s+(se|esta|me|va)\s+(\w+\s+){0,2})$/;
const spanishNo = /\bno\s+$/;
const NOUN_PROBLEMS: Problem[] = ["undershoot", "neck", "missFar", "missClose", "burst"];
function isNegated(before: string, problem: Problem): boolean {
  return negation.test(before) || (!NOUN_PROBLEMS.includes(problem) && spanishNo.test(before));
}

function detectProblem(text: string): Problem | null {
  const good = goodPattern.exec(text);
  if (good) return isNegated(text.slice(0, good.index), "good") ? "weaponBad" : "good";
  for (const [problem, re] of problemPatterns) {
    const m = re.exec(text);
    if (m && (problem === "tooSlow" || problem === "good" || !isNegated(text.slice(0, m.index), problem))) return problem;
  }
  return null;
}

/**
 * Rule-based reading of free text. Each clause is read on its own so that
 * "UMP no peito, XM8 passa, M1014 boa" yields three independent issues.
 */
export function parseFeedback(raw: string): Issue[] {
  const issues: Issue[] = [];
  let pending: string[] = [];
  let last: string[] = [];
  for (const sentence of normalizeText(raw).split(/[.!?\n]+/)) {
    last = [];
    for (const seg of sentence.split(/[,;]|\b(?:mas|porem|enquanto|ja|e|but|and|while|pero|mientras|y)\b/)) {
      const text = seg.trim();
      if (!text) continue;
      const weapons = weaponPatterns.filter((w) => w.re.test(text)).map((w) => w.id);
      const component = scopePatterns.find(([, re]) => re.test(text))?.[0] ?? null;
      const problem = detectProblem(text);
      if (!problem) { pending.push(...weapons); continue; }
      let targets = [...pending, ...weapons];
      pending = [];
      if (!targets.length && !component) targets = last;
      last = targets.length ? targets : last;
      for (const weapon of targets.length ? new Set(targets) : [null]) issues.push({ weapon, component, problem });
    }
  }
  return issues.filter((x, i) => issues.findIndex((y) => y.weapon === x.weapon && y.component === x.component && y.problem === x.problem) === i).slice(0, 10);
}

/**
 * Signed first step per problem, in points (heuristic). Absent = no direction can be
 * inferred, so the engine asks for a test instead of moving a number.
 */
const STEP: Partial<Record<Problem, number>> = {
  undershoot: 4, tooSlow: 3, heavy: 3, neck: 2, overshoot: -4, tooFast: -3, light: -3, shaky: -2, good: 0,
};

export interface FeedbackPlan { adjustments: Adjustment[]; notices: Message[]; needsData: boolean }

/** Turns issues into bounded moves; never touches a slider no issue refers to. */
export function planFeedback(state: EngineState, issues: Issue[]): FeedbackPlan {
  const notices: Message[] = [];
  const notice = (key: string, params?: Message["params"]) => { if (!notices.some((n) => n.key === key && JSON.stringify(n.params) === JSON.stringify(params))) notices.push({ key: `plan.${key}`, ...(params && { params }) }); };
  if (!issues.length) return { adjustments: [], notices: [{ key: "plan.notUnderstood" }], needsData: true };
  if (hasPerformanceProblem(state) && issues.some((i) => i.problem !== "good")) return { adjustments: [], notices: [{ key: "plan.performance" }], needsData: true };

  const moves = new Map<string, { weapon: string | null; component: Component; deltas: number[] }>();
  for (const issue of issues) {
    const choice = issue.weapon ? state.input.weapons.find((w) => w.id === issue.weapon) : undefined;
    const name = WEAPONS.find((w) => w.id === issue.weapon)?.name ?? "";
    if (issue.weapon && !choice) { notice("weaponNotSelected", { weapon: name }); continue; }
    const step = STEP[issue.problem];
    if (step === undefined) { notice(`need.${issue.problem}`); continue; }
    let component = issue.component;
    // A scope the weapon cannot use means the report was misread or mistyped: ask, move nothing.
    if (choice && component && component !== "freeLook" && !fits(choice.id, component)) { notice("scopeMismatch", { weapon: name }); continue; }
    component ??= choice ? primaryComponent(choice) : null;
    if (!component) {
      if (issue.problem === "good") continue;
      const all = new Set(state.input.weapons.map(primaryComponent));
      if (all.size > 1) { notice("whichWeapon"); continue; }
      component = [...all][0]!;
    }
    const key = `${issue.weapon}|${component}`;
    const m = moves.get(key) ?? { weapon: issue.weapon, component, deltas: [] };
    m.deltas.push(step);
    moves.set(key, m);
  }

  const adjustments: Adjustment[] = [];
  for (const { weapon, component, deltas } of moves.values()) {
    const up = Math.max(0, ...deltas), down = Math.min(0, ...deltas);
    if (up && down) { notice("contradiction"); continue; }
    let delta = up || down;
    if (delta) {
      const past = pastDeltas(state.adjustments, weapon, component);
      if (isOscillating(past, Math.sign(delta))) { notice("oscillation"); continue; }
      const previous = past.at(-1);
      if (previous !== undefined && Math.sign(previous) !== Math.sign(delta)) { delta = Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta) / 2)); notice("halved"); }
    }
    adjustments.push({ weapon, component, delta, origin: "feedback" });
  }
  if (adjustments.some((a) => a.delta !== 0 && a.weapon && adjustments.some((b) => b.weapon !== a.weapon && b.component === a.component))) notice("shared");
  const moved = adjustments.some((a) => a.delta !== 0);
  return { adjustments, notices, needsData: !moved && issues.some((i) => i.problem !== "good") };
}
