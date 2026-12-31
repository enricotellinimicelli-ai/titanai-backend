import { NextResponse } from "next/server";
import { aiProvider, grokConfig, grokStatus } from "@/lib/ai/grokClient";
import { subjectOf } from "@/lib/limits/request";
import { usageStore } from "@/lib/limits/store";

export const dynamic = "force-dynamic";
/** Says whether the AI is set up. It does not call the provider, so it cannot promise the key is valid. */
export async function GET(req: Request) {
  const status = grokStatus();
  if (status !== "ready") return NextResponse.json({ status, remaining: 0 });
  try {
    const { dailyLimit } = grokConfig();
    const used = await usageStore().used("ai", (await subjectOf(req)).id);
    return NextResponse.json({ status, provider: aiProvider(), remaining: Math.max(0, dailyLimit - used), limit: dailyLimit });
  } catch { return NextResponse.json({ status: "unavailable", remaining: 0 }); }
}
