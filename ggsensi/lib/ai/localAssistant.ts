import { parseFeedback, normalizeText } from "@/lib/engine/feedbackAnalyzer";
import { analyzePerformance } from "@/lib/engine/performanceAnalyzer";
import { adviseDpi } from "@/lib/engine/dpiAdvisor";
import { recommendHud } from "@/lib/engine/hudRecommendation";
import { proposeFromIssues, type Proposal } from "@/lib/engine/recommendationEngine";
import type { Message } from "@/lib/engine/sensitivityEngine";
import type { EngineState } from "@/lib/validation/schemas";

/** Rule-based stand-in used when Grok is off. Always labelled as such in the interface. */
export function localReply(text: string, state: EngineState | null): { messages: Message[]; proposal: Proposal | null } {
  const s = normalizeText(text);
  if (/\bdpi\b|densidade|density|densidad|menor largura/.test(s)) return { messages: state ? adviseDpi(state.input).notes : [{ key: "loc.dpi" }], proposal: null };
  if (/\bhud\b|botao|button|boton/.test(s)) return { messages: state ? recommendHud(state.input).notes : [{ key: "loc.hud" }], proposal: null };
  if (/\bfps\b|trav|lag|quente|esquent|heat|stutter|calient/.test(s)) return { messages: state ? analyzePerformance(state.input.device).notes : [{ key: "loc.fps" }], proposal: null };
  const issues = parseFeedback(text);
  if (issues.length) {
    if (!state) return { messages: [{ key: "loc.needConfig" }], proposal: null };
    return { messages: [{ key: "loc.read" }], proposal: proposeFromIssues(state, issues) };
  }
  if (/trein|train|entren/.test(s)) return { messages: [{ key: "train.log" }, { key: "cal.how" }], proposal: null };
  if (/por que|porque|why|explica/.test(s)) return { messages: [{ key: "loc.why" }], proposal: null };
  return { messages: [{ key: "loc.help" }], proposal: null };
}
