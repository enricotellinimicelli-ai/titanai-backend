import { describe, expect, it } from "vitest";
import { adviseDpi, matchSensitivity } from "@/lib/engine/dpiAdvisor";
import { applyAdjustments, compute, createState, normalizedWeights, primaryComponent, relevance, setManual } from "@/lib/engine/sensitivityEngine";
import { decide, sessionStats } from "@/lib/engine/calibrationEngine";
import { grounding, wilson } from "@/lib/engine/confidenceEstimator";
import { parseFeedback } from "@/lib/engine/feedbackAnalyzer";
import { proposeFromIssues } from "@/lib/engine/recommendationEngine";
import { measureDrag, mad, median, summarizeDrags } from "@/lib/calibration/dragAnalysis";
import { inputSchema, sessionSchema, type SensiDraft, type Session } from "@/lib/validation/schemas";

const current = { general: 175, redDot: 168, scope2x: 156, scope4x: 140, sniper: 90, freeLook: 100 };
export const g55: SensiDraft = {
  platform: "android", device: { brand: "Motorola", model: "Moto G55 5G", refreshHz: 120 },
  player: { fingers: 2, drag: "short", mode: "cs" }, current,
  weapons: [{ id: "ump" }, { id: "xm8" }, { id: "m1014" }], priority: "ump",
};
const session = (o: Partial<Session>): Session => ({ weapon: "ump", component: "general", distance: "short", attempts: 20, below: 0, head: 0, above: 0, lateral: 0, invalid: 0, value: 175, ...o });

describe("base calculation", () => {
  it("scenario 1: keeps the player's own values when there is no evidence", () => {
    expect(compute(createState(g55)).values).toEqual(current);
  });
  it("scenario 11: same input, same output", () => {
    expect(compute(createState(g55))).toEqual(compute(createState(structuredClone(g55))));
  });
  it("scenario 7: works with no technical data, and says it is heuristic", () => {
    const s = createState({ platform: "android", weapons: [{ id: "ump" }], priority: "ump" });
    expect(s.sources.general).toBe("heuristic");
    expect(grounding(s)).toBe("initial");
  });
  it("hardware never changes a number", () => {
    const a = compute(createState({ ...g55, current: null })).values;
    const b = compute(createState({ ...g55, current: null, device: { ramGb: 16, refreshHz: 60, fps: 30 } })).values;
    expect(a).toEqual(b);
  });
  it("prefers current over approved history over heuristic", () => {
    const approved = { ...current, general: 120 };
    expect(createState(g55, approved).base.general).toBe(175);
    expect(createState({ ...g55, current: null }, approved).base.general).toBe(120);
  });
  it("scenario 13: preference only moves the general slider, by at most 4", () => {
    const v = compute(createState({ ...g55, player: { preference: "low" } })).values;
    expect(v).toEqual({ ...current, general: 171 });
  });
  it("scenario 10: rejects out-of-range, text, duplicates and foreign priority", () => {
    for (const general of [-1, 201, 1.5, "abc" as never]) expect(inputSchema.safeParse({ ...g55, current: { ...current, general } }).success).toBe(false);
    expect(inputSchema.safeParse({ ...g55, weapons: [{ id: "ump" }, { id: "ump" }] }).success).toBe(false);
    expect(inputSchema.safeParse({ ...g55, priority: "awm" }).success).toBe(false);
    expect(inputSchema.safeParse({ ...g55, weapons: [] }).success).toBe(false);
  });
});

describe("weapon weighting", () => {
  it("scenario 12: five weapons normalise to 1 with priority on top", () => {
    const w = normalizedWeights(inputSchema.parse({ ...g55, weapons: ["ump", "xm8", "m1014", "awm", "deagle"].map((id) => ({ id })), priority: "awm" }));
    expect(Object.values(w).reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(w.awm).toBeCloseTo(2 / 6);
  });
  it("a shotgun never moves the sniper slider", () => {
    const s = createState({ ...g55, weapons: [{ id: "m1014" }, { id: "awm" }], priority: "m1014" });
    const v = compute(applyAdjustments(s, [{ weapon: "m1014", component: "sniper", delta: 8, origin: "feedback" }])).values;
    expect(v.sniper).toBe(90);
  });
  it("clamps to the scale", () => {
    const s = createState({ ...g55, current: { ...current, general: 199 } });
    expect(compute(applyAdjustments(s, [{ weapon: "ump", component: "general", delta: 8, origin: "session" }])).values.general).toBe(200);
  });
  it("individual mode uses only the priority weapon's corrections", () => {
    const s = createState({ ...g55, calcMode: "individual" });
    const r = compute(applyAdjustments(s, [{ weapon: "m1014", component: "general", delta: -4, origin: "feedback" }]));
    expect(r.values.general).toBe(175);
    expect(r.perWeapon.find((p) => p.weapon === "m1014")!.values.general).toBe(171);
  });
  it("manual edits reset only that slider", () => {
    const s = applyAdjustments(createState(g55), [{ weapon: "ump", component: "general", delta: 4, origin: "feedback" }, { weapon: "xm8", component: "scope2x", delta: -4, origin: "feedback" }]);
    expect(compute(setManual(s, "general", 150)).values).toMatchObject({ general: 150, scope2x: 152 });
  });
});

describe("feedback", () => {
  it("reads each weapon separately", () => {
    expect(parseFeedback("Minha UMP está grudando no peito, a XM8 está passando da cabeça e a M1014 está boa.")).toEqual([
      { weapon: "ump", component: null, problem: "undershoot" },
      { weapon: "xm8", component: null, problem: "overshoot" },
      { weapon: "m1014", component: null, problem: "good" },
    ]);
  });
  it.each([
    ["Com a UMP a mira fica no peito, mas com a XM8 passa da cabeça.", [["ump", "undershoot"], ["xm8", "overshoot"]]],
    ["Quando puxo com a M1014 a mira sobe demais.", [["m1014", "overshoot"]]],
    ["Minha sensibilidade está boa de perto, mas ruim de longe.", [[null, "good"], [null, "missFar"]]],
    ["A UMP e a MP40 grudam no peito", [["ump", "undershoot"], ["mp40", "undershoot"]]],
    ["a UMP não está boa", [["ump", "weaponBad"]]],
    ["a UMP não passa da cabeça", []],
    ["My UMP sticks to the chest but the XM8 goes over the head", [["ump", "undershoot"], ["xm8", "overshoot"]]],
    ["La UMP se queda en el pecho y la XM8 se pasa de la cabeza", [["ump", "undershoot"], ["xm8", "overshoot"]]],
    ["oi tudo bem", []],
  ])("%s", (text, want) => {
    expect(parseFeedback(text).map((i) => [i.weapon, i.problem])).toEqual(want);
  });
  it.each([
    ["a ump tá ótima a sensi, mas a xm8 tá indo muito pra cima, oq fzr?", "overshoot"],
    ["ump ta otima, xm8 subindo muito", "overshoot"],
    ["ump boa, xm8 fica muito embaixo", "undershoot"],
    ["ump boa, xm8 vai pra baixo", "undershoot"],
    ["ump is great but the xm8 goes too high", "overshoot"],
    ["la ump está perfecta, pero la xm8 se va muy arriba", "overshoot"],
    ["ump boa, xm8 sobe muito devagar", "tooSlow"],
  ])("reads everyday wording: %s", (text, problem) => {
    expect(parseFeedback(text)).toEqual([{ weapon: "ump", component: null, problem: "good" }, { weapon: "xm8", component: null, problem }]);
  });
  it("fixes UMP and XM8 on different sliders and leaves the rest alone", () => {
    const p = proposeFromIssues(createState(g55), parseFeedback("UMP no peito, XM8 passando da cabeça"));
    expect(p.after).toEqual({ ...current, general: 179, scope2x: 152 });
  });
  it("a weapon that is good holds back a shared slider", () => {
    const p = proposeFromIssues(createState(g55), parseFeedback("UMP no peito, M1014 está boa"));
    expect(p.after.general).toBeGreaterThan(175);
    expect(p.after.general).toBeLessThan(179);
    expect(p.notices.map((n) => n.key)).toContain("plan.shared");
  });
  it("scenario 4 and 5: direction is right", () => {
    const s = createState({ ...g55, weapons: [{ id: "ump" }] });
    expect(proposeFromIssues(s, [{ weapon: null, component: null, problem: "undershoot" }]).after.general).toBe(179);
    expect(proposeFromIssues(s, [{ weapon: null, component: null, problem: "overshoot" }]).after.general).toBe(171);
  });
  it("scenario 6: conflicting weapons on one slider surface alternatives", () => {
    const s = createState({ ...g55, weapons: [{ id: "ump" }, { id: "m1014" }] });
    const p = proposeFromIssues(s, [{ weapon: "ump", component: null, problem: "undershoot" }, { weapon: "m1014", component: null, problem: "overshoot" }]);
    expect(p.conflicts[0]!.options).toEqual([{ weapon: "ump", value: 179 }, { weapon: "m1014", value: 171 }]);
  });
  it("asks instead of guessing when the slider is ambiguous or no direction exists", () => {
    const s = createState(g55);
    expect(proposeFromIssues(s, [{ weapon: null, component: null, problem: "undershoot" }])).toMatchObject({ changes: [], needsData: true });
    expect(proposeFromIssues(s, [{ weapon: "ump", component: null, problem: "missFar" }])).toMatchObject({ changes: [], needsData: true });
    expect(proposeFromIssues(s, [{ weapon: "ump", component: null, problem: "undershoot" }, { weapon: "ump", component: null, problem: "overshoot" }]).changes).toEqual([]);
  });
  it("does not chase sensitivity when the device stutters", () => {
    const s = createState({ ...g55, device: { stability: ["stutter"] } });
    expect(proposeFromIssues(s, parseFeedback("UMP no peito")).changes).toEqual([]);
  });
});

describe("calibration", () => {
  const s0 = createState(g55);
  it("computes the stats", () => {
    const st = sessionStats(session({ below: 10, head: 6, above: 2, invalid: 2 }));
    expect(st.valid).toBe(18);
    expect(st.verticalError).toBeCloseTo(8 / 18);
  });
  it("requires categories to add up", () => expect(sessionSchema.safeParse(session({ below: 3 })).success).toBe(false));
  it("scenario 14: refuses to conclude from few valid attempts", () => {
    expect(decide(s0, session({ attempts: 10, below: 5, invalid: 5 }))).toMatchObject({ outcome: "stop", adjustment: null });
  });
  it("moves up when short, down when past, never above 8", () => {
    expect(decide(s0, session({ below: 20 })).adjustment!.delta).toBe(8);
    expect(decide(s0, session({ above: 10, head: 10 })).adjustment!.delta).toBe(-5);
    expect(decide(s0, session({ attempts: 10, below: 10 })).adjustment!.delta).toBe(4);
  });
  it("stops on inconsistent, lateral and unstable-device data", () => {
    expect(decide(s0, session({ below: 8, above: 7, head: 5 })).reasons[0]!.key).toBe("cal.inconsistent");
    expect(decide(s0, session({ lateral: 9, head: 5, below: 6 })).reasons[0]!.key).toBe("cal.lateral");
    expect(decide(createState({ ...g55, device: { stability: ["delay"] } }), session({ below: 20 })).reasons[0]!.key).toBe("cal.performance");
  });
  it("returns to the best earlier value when results get clearly worse", () => {
    const s = { ...s0, sessions: [session({ head: 14, below: 6, value: 170 })] };
    expect(decide(s, session({ head: 5, above: 15, value: 178 }))).toMatchObject({ outcome: "revert", revertTo: 170 });
  });
  it("detects oscillation and conflicting distances", () => {
    const adj = (delta: number) => ({ weapon: "ump", component: "general" as const, delta, origin: "session" as const });
    expect(decide(applyAdjustments(s0, [adj(4), adj(-2)]), session({ below: 12, head: 8 })).reasons[0]!.key).toBe("cal.oscillation");
    const far = { ...s0, sessions: [session({ distance: "long", above: 12, head: 8 })] };
    expect(decide(far, session({ below: 12, head: 8 })).reasons[0]!.key).toBe("cal.distanceConflict");
  });
  it("grounding needs real evidence", () => {
    expect(grounding({ ...s0, sessions: [session({ head: 20 })] })).toBe("partial");
    expect(grounding({ ...s0, sessions: [1, 2, 3].map(() => session({ head: 20 })) })).toBe("tested");
    expect(wilson(5, 10)[0]).toBeCloseTo(0.237, 2);
  });
});

describe("dpi and drag", () => {
  it("scenario 2 and 3: per-platform advice", () => {
    expect(adviseDpi(inputSchema.parse({ ...g55, platform: "iphone" }))).toMatchObject({ kind: "iphone", range: null });
    expect(adviseDpi(inputSchema.parse({ ...g55, platform: "emulator", emulator: { mouseDpi: 800, sensX: 1.5 } })).notes).toContainEqual({ key: "dpi.emuEffective", params: { value: 1200 } });
    expect(adviseDpi(inputSchema.parse({ ...g55, device: { dpiMode: "default", smallestWidth: 400 } })).range).toEqual([360, 440]);
    expect(matchSensitivity(800, 1, 1600)).toBe(0.5);
  });
  it("robust stats ignore one wild swipe", () => {
    expect(median([1, 2, 3, 100])).toBe(2.5);
    expect(mad([1, 1, 1, 100])).toBe(0);
    const swipe = (dx: number) => measureDrag([{ x: 0.5, y: 0.8, t: 0 }, { x: 0.5, y: 0.5, t: 50 }, { x: 0.5 + dx, y: 0.3, t: 100 }], { x: 0.5, y: 0.3 })!;
    expect(summarizeDrags([swipe(0), swipe(0), swipe(0), swipe(0.4)])).toMatchObject({ consistent: true, lateral: null, vertical: null });
    expect(measureDrag([{ x: 0, y: 0, t: 0 }], { x: 0, y: 0 })).toBeNull();
  });
});

describe("scope compatibility", () => {
  const input = (weapons: object[], priority: string) => ({ platform: "android", weapons, priority, current: { general: 175, redDot: 168, scope2x: 156, scope4x: 140, sniper: 90, freeLook: 100 } }) as SensiDraft;
  it("a UMP report about the AWM scope asks instead of moving the sniper slider", () => {
    const s = createState(input([{ id: "ump" }, { id: "awm" }], "ump"));
    const p = proposeFromIssues(s, [{ weapon: "ump", component: "sniper", problem: "undershoot" }]);
    expect(p.changes).toEqual([]);
    expect(p.notices.map((n) => n.key)).toContain("plan.scopeMismatch");
    expect(proposeFromIssues(s, [{ weapon: "awm", component: "sniper", problem: "undershoot" }]).changes.map((c) => c.component)).toEqual(["sniper"]);
  });
  it("ignores an impossible scope saved by an older version", () => {
    const s = createState(input([{ id: "ump", scope: "sniper" }], "ump"));
    expect(primaryComponent(s.input.weapons[0]!)).toBe("general");
    expect(relevance(s.input.weapons[0]!, "sniper")).toBe(0);
  });
});
