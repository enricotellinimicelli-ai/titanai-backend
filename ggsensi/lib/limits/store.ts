import "server-only";
import { adminClient } from "@/lib/auth/server";
import { dayKey, monthKey } from "./day";

export type QuotaKind = "ai" | "ai_ip" | "generation" | "visit";
export interface UsageStore {
  durable: boolean;
  used(kind: QuotaKind, subject: string): Promise<number>;
  /** Atomically counts one use. Returns the new total, or null when the limit was already reached. */
  take(kind: QuotaKind, subject: string, limit: number): Promise<number | null>;
  refund(kind: QuotaKind, subject: string): Promise<void>;
  /** Atomically reserves spend for the month. False when it would exceed the budget. */
  reserve(usd: number, budget: number): Promise<boolean>;
  /** Corrects a reservation once the real cost is known (delta may be negative). */
  settle(deltaUsd: number): Promise<void>;
}

/** Per-process store. Fine for one server; on serverless each instance counts separately. */
export class MemoryStore implements UsageStore {
  durable = false;
  private counts = new Map<string, number>();
  private spend = new Map<string, number>();
  private key(kind: QuotaKind, subject: string) {
    const day = dayKey();
    if (this.counts.size > 50_000) for (const k of this.counts.keys()) if (!k.startsWith(day)) this.counts.delete(k);
    return `${day}|${kind}|${subject}`;
  }
  async used(kind: QuotaKind, subject: string) { return this.counts.get(this.key(kind, subject)) ?? 0; }
  async take(kind: QuotaKind, subject: string, limit: number) {
    const k = this.key(kind, subject), n = this.counts.get(k) ?? 0;
    if (n >= limit) return null;
    this.counts.set(k, n + 1);
    return n + 1;
  }
  async refund(kind: QuotaKind, subject: string) {
    const k = this.key(kind, subject);
    this.counts.set(k, Math.max(0, (this.counts.get(k) ?? 0) - 1));
  }
  async reserve(usd: number, budget: number) {
    const m = monthKey(), s = this.spend.get(m) ?? 0;
    if (s + usd > budget) return false;
    this.spend.set(m, s + usd);
    return true;
  }
  async settle(delta: number) {
    const m = monthKey();
    this.spend.set(m, Math.max(0, (this.spend.get(m) ?? 0) + delta));
  }
}

type Admin = NonNullable<ReturnType<typeof adminClient>>;
/** Errors throw: if usage cannot be counted, paid calls must not go through. */
export class SupabaseStore implements UsageStore {
  durable = true;
  constructor(private db: Admin) {}
  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.db.rpc(fn, args);
    if (error) throw new Error(`usage store: ${error.message}`);
    return data as T;
  }
  async used(kind: QuotaKind, subject: string) {
    const { data, error } = await this.db.from("daily_usage").select("used").match({ day: dayKey(), kind, subject }).maybeSingle();
    if (error) throw new Error(`usage store: ${error.message}`);
    return (data?.used as number | undefined) ?? 0;
  }
  take(kind: QuotaKind, subject: string, limit: number) { return this.rpc<number | null>("take_quota", { p_day: dayKey(), p_kind: kind, p_subject: subject, p_limit: limit }); }
  async refund(kind: QuotaKind, subject: string) { await this.rpc("refund_quota", { p_day: dayKey(), p_kind: kind, p_subject: subject }); }
  reserve(usd: number, budget: number) { return this.rpc<boolean>("reserve_ai_spend", { p_month: monthKey(), p_usd: usd, p_budget: budget }); }
  async settle(delta: number) { await this.rpc("settle_ai_spend", { p_month: monthKey(), p_delta: delta }); }
}

const holder = globalThis as unknown as { __ggUsage?: UsageStore };
export function usageStore(): UsageStore {
  if (!holder.__ggUsage) {
    const db = adminClient();
    holder.__ggUsage = db ? new SupabaseStore(db) : new MemoryStore();
  }
  return holder.__ggUsage;
}
export function setUsageStore(s: UsageStore | undefined) { holder.__ggUsage = s; }
