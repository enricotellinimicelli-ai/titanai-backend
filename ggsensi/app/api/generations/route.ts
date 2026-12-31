import { NextResponse } from "next/server";
import { nextReset } from "@/lib/limits/day";
import { HttpError, assertSameOrigin, burstGuard, positiveInt, subjectOf } from "@/lib/limits/request";
import { usageStore } from "@/lib/limits/store";

export const dynamic = "force-dynamic";
const limit = () => positiveInt(process.env.DAILY_GENERATION_LIMIT, 5);

export async function GET(req: Request) {
  try {
    const used = await usageStore().used("generation", (await subjectOf(req)).id);
    return NextResponse.json({ limit: limit(), remaining: Math.max(0, limit() - used), resetAt: nextReset() });
  } catch { return NextResponse.json({ error: "internal" }, { status: 500 }); }
}
/** Called after the engine has produced a valid result, so failures never cost a generation. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const who = await subjectOf(req);
    burstGuard(`gen:${who.id}`, 20);
    const used = await usageStore().take("generation", who.id, limit());
    if (used === null) return NextResponse.json({ error: "daily_limit", limit: limit(), remaining: 0, resetAt: nextReset() }, { status: 429 });
    return NextResponse.json({ limit: limit(), remaining: limit() - used, resetAt: nextReset() });
  } catch (e) {
    return e instanceof HttpError ? NextResponse.json({ error: e.code }, { status: e.status }) : NextResponse.json({ error: "internal" }, { status: 500 });
  }
}
