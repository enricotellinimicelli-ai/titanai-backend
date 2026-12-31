import type { Adjustment, Component, EngineState, Issue, Values } from "@/lib/validation/schemas";
import { COMPONENTS } from "@/lib/validation/schemas";
import { planFeedback } from "./feedbackAnalyzer";
import { applyAdjustments, compute, type Conflict, type Message } from "./sensitivityEngine";

export interface Change { component: Component; before: number; after: number }
export interface Proposal {
  before: Values; after: Values; changes: Change[]; adjustments: Adjustment[];
  notices: Message[]; conflicts: Conflict[]; needsData: boolean;
}
export function propose(state: EngineState, adjustments: Adjustment[], notices: Message[] = [], needsData = false): Proposal {
  const before = compute(state).values;
  const next = compute(applyAdjustments(state, adjustments));
  return {
    before, after: next.values, adjustments, notices, conflicts: next.conflicts, needsData,
    changes: COMPONENTS.filter((c) => before[c] !== next.values[c]).map((component) => ({ component, before: before[component], after: next.values[component] })),
  };
}
export function proposeFromIssues(state: EngineState, issues: Issue[]): Proposal {
  const plan = planFeedback(state, issues);
  return propose(state, plan.adjustments, plan.notices, plan.needsData);
}
