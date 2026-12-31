import { NextResponse } from "next/server";
import models from "@/lib/device/models.json";

/** Turns an Android model code (SM-A546E) into its shop name. Nothing is stored. */
export function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code")?.trim().toLowerCase().slice(0, 40) ?? "";
  const table = models as unknown as Record<string, [string, string]>;
  const hit = Object.hasOwn(table, code) ? table[code] : undefined;
  return NextResponse.json(hit ? { brand: hit[0], name: hit[1] } : null, { headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } });
}
