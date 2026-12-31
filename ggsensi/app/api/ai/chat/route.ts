import { chat } from "@/lib/ai/grokAnalyzer";
import { chatRequest } from "@/lib/ai/grokValidator";
import { aiRoute } from "@/lib/ai/route";

export const maxDuration = 60;
export const POST = aiRoute("chat", chatRequest, chat, false);
