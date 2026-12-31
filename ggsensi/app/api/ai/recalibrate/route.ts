import { recalibrate } from "@/lib/ai/grokAnalyzer";
import { recalibrateRequest } from "@/lib/ai/grokValidator";
import { aiRoute } from "@/lib/ai/route";

export const maxDuration = 60;
export const POST = aiRoute("recalibrate", recalibrateRequest, recalibrate, true);
