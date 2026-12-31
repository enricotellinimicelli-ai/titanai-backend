import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { nextReset } from "@/lib/limits/day";
import { HttpError, assertSameOrigin, burstGuard, readJson, subjectOf } from "@/lib/limits/request";
import { usageStore } from "@/lib/limits/store";
import { GrokError, grokConfig } from "./grokClient";
import { cacheKey, cached, remember } from "./grokAnalyzer";

const MAX_BODY = 48 * 1024;
/** Carriers put many players behind one IP, so the per-IP cap is a multiple of the personal one. */
const IP_FACTOR = 10;

const fail = (status: number, code: string) => NextResponse.json({ error: code }, { status, headers: { "Cache-Control": "no-store" } });

/** Shared pipeline: origin → config → size → Zod → burst → cache → quota → Grok. */
export function aiRoute<S extends z.ZodType, R>(kind: string, schema: S, run: (req: z.infer<S>) => Promise<R>, cacheable: boolean) {
  return async function POST(req: Request) {
    try {
      assertSameOrigin(req);
      const cfg = grokConfig();
      const parsed = schema.safeParse(await readJson(req, MAX_BODY));
      if (!parsed.success) return fail(400, "invalid_request");
      const who = await subjectOf(req);
      burstGuard(`${who.id}`);
      burstGuard(`ip:${who.ip}`, 60);

      const store = usageStore();
      const key = cacheKey(kind, parsed.data);
      let remaining: number;
      let pending = cacheable ? cached<R>(key) : null;
      if (pending) remaining = cfg.dailyLimit - (await store.used("ai", who.id));
      else {
        const used = await store.take("ai", who.id, cfg.dailyLimit);
        if (used === null) return NextResponse.json({ error: "daily_limit", resetAt: nextReset() }, { status: 429 });
        if ((await store.take("ai_ip", who.ip, cfg.dailyLimit * IP_FACTOR)) === null) { await store.refund("ai", who.id); return fail(429, "daily_limit"); }
        remaining = cfg.dailyLimit - used;
        const call = () => run(parsed.data);
        pending = cacheable ? remember(key, call) : call();
        pending.catch(() => undefined);
        try { await pending; } catch (e) {
          await Promise.all([store.refund("ai", who.id), store.refund("ai_ip", who.ip)]);
          throw e;
        }
      }
      return NextResponse.json({ source: "grok", remaining, result: await pending }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.code);
      if (e instanceof GrokError) {
        if (!["disabled", "not_configured"].includes(e.code)) console.error(`[ai:${kind}] ${e.code} ${e.message}`);
        return fail(503, e.code);
      }
      console.error(`[ai:${kind}]`, e instanceof Error ? e.message : "unknown");
      return fail(500, "internal");
    }
  };
}
