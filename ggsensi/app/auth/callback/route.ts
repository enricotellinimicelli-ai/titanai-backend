import { NextResponse } from "next/server";
import { userClient } from "@/lib/auth/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const c = await userClient();
  const ok = code && c ? !(await c.auth.exchangeCodeForSession(code)).error : false;
  return NextResponse.redirect(new URL(ok ? "/perfil" : "/perfil?erro=login", url.origin));
}
