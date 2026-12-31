"use client";
import { dayKey, nextReset } from "@/lib/limits/day";
import { localUsage } from "@/lib/storage/settings";

export interface Quota { limit: number; remaining: number; resetAt: string; local: boolean }
const LOCAL_LIMIT = 5;
function localQuota(): Quota {
  const u = localUsage.get();
  return { limit: LOCAL_LIMIT, remaining: Math.max(0, LOCAL_LIMIT - (u.day === dayKey() ? u.used : 0)), resetAt: nextReset().toISOString(), local: true };
}
export async function getQuota(): Promise<Quota> {
  try {
    const r = await fetch("/api/generations", { cache: "no-store" });
    if (r.ok) return { ...(await r.json()), local: false };
  } catch { /* offline */ }
  return localQuota();
}
/** Offline, a local counter stands in. It is a courtesy limit, not enforcement. */
export async function takeGeneration(): Promise<Quota | null> {
  try {
    const r = await fetch("/api/generations", { method: "POST" });
    if (r.status === 429) return null;
    if (r.ok) return { ...(await r.json()), local: false };
  } catch { /* offline */ }
  const q = localQuota();
  if (!q.remaining) return null;
  const u = localUsage.get();
  localUsage.set({ day: dayKey(), used: (u.day === dayKey() ? u.used : 0) + 1 });
  return { ...q, remaining: q.remaining - 1 };
}
