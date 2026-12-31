import { NextResponse } from "next/server";
import { adminClient, currentUserId } from "@/lib/auth/server";
import { HttpError, assertSameOrigin } from "@/lib/limits/request";

/** Deletes the signed-in user; every owned row goes with it (ON DELETE CASCADE). */
export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const [admin, id] = [adminClient(), await currentUserId()];
    if (!admin) return NextResponse.json({ error: "not_configured" }, { status: 503 });
    if (!id) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    await admin.from("daily_usage").delete().eq("subject", `u:${id}`);
    const { error } = await admin.auth.admin.deleteUser(id);
    return error ? NextResponse.json({ error: "internal" }, { status: 500 }) : NextResponse.json({ ok: true });
  } catch (e) {
    return e instanceof HttpError ? NextResponse.json({ error: e.code }, { status: e.status }) : NextResponse.json({ error: "internal" }, { status: 500 });
  }
}
