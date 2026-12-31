import "server-only";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { currentUserId } from "@/lib/auth/server";
import { dayKey } from "./day";

const fallbackSecret = randomBytes(32).toString("hex");
function secret(): string {
  if (process.env.APP_SECRET) return process.env.APP_SECRET;
  // Lets the app work with only the AI key set; the hash cannot be reversed into the key.
  const key = process.env.XAI_API_KEY || process.env.GROQ_API_KEY;
  return key ? createHash("sha256").update(`ggsensi:${key}`).digest("hex") : fallbackSecret;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export class HttpError extends Error { constructor(public status: number, public code: string) { super(code); } }

const COOKIE = "gg_guest";
async function guestId(): Promise<string> {
  const jar = await cookies();
  const [id, mac] = jar.get(COOKIE)?.value.split(".") ?? [];
  if (id && mac) {
    const a = Buffer.from(mac), b = Buffer.from(sign(id));
    if (a.length === b.length && timingSafeEqual(a, b)) return id;
  }
  const fresh = randomUUID();
  jar.set(COOKIE, `${fresh}.${sign(fresh)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 86400 * 30, path: "/" });
  return fresh;
}
export interface Subject { id: string; ip: string }
/** The IP is only ever kept as a keyed hash that changes every day. */
export async function subjectOf(req: Request): Promise<Subject> {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const user = await currentUserId();
  return { id: user ? `u:${user}` : `g:${await guestId()}`, ip: sign(`${dayKey()}|${ip}`) };
}

export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) throw new HttpError(403, "forbidden_origin");
}
export async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes) throw new HttpError(413, "too_large");
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid_json");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) { await reader.cancel(); throw new HttpError(413, "too_large"); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new HttpError(400, "invalid_json"); }
}

const hits = new Map<string, number[]>();
/** Short burst guard, per process. Daily limits are the durable control. */
export function burstGuard(key: string, max = 6, windowMs = 60_000, now = Date.now()) {
  if (hits.size > 10_000) for (const [k, v] of hits) if ((v.at(-1) ?? 0) < now - windowMs) hits.delete(k);
  const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= max) throw new HttpError(429, "too_fast");
  hits.set(key, [...recent, now]);
}
export function positiveInt(v: string | undefined, fallback: number): number {
  const n = Number(v);
  return v?.trim() && Number.isInteger(n) && n >= 0 ? n : fallback;
}
