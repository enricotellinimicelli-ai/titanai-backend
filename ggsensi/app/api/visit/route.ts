import { NextResponse } from "next/server";
import { HttpError, assertSameOrigin, burstGuard, subjectOf } from "@/lib/limits/request";
import { usageStore } from "@/lib/limits/store";

export const dynamic = "force-dynamic";
/** Counts a visitor once a day. Repeating it changes nothing. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const who = await subjectOf(req);
    // Generous because mobile carriers put many players behind one address.
    burstGuard(`visit:${who.ip}`, 60);
    await usageStore().take("visit", who.id, 1);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return e instanceof HttpError ? NextResponse.json({ error: e.code }, { status: e.status }) : NextResponse.json({ error: "internal" }, { status: 500 });
  }
}
