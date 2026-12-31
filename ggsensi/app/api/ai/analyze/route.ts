import { analyze } from "@/lib/ai/grokAnalyzer";
import { analyzeRequest } from "@/lib/ai/grokValidator";
import { aiRoute } from "@/lib/ai/route";

export const maxDuration = 60;
export const POST = aiRoute("analyze", analyzeRequest, analyze, true);
