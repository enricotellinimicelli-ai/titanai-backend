"use client";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/lib/auth/client";
import { useT } from "@/lib/i18n";
import { Card } from "../ui";

const row = z.object({ id: z.string(), title: z.string(), description: z.string(), nickname: z.string(), hidden: z.boolean(), reports: z.record(z.string(), z.number()), total: z.number() });
type Row = z.infer<typeof row>;

/** Renders nothing for ordinary players; the database checks the role again on every call. */
export function Moderation({ onChange }: { onChange: () => void }) {
  const { t, td } = useT();
  const [rows, setRows] = useState<Row[] | null>(null), [confirm, setConfirm] = useState<string | null>(null), [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const db = supabase()!;
    if (!(await db.rpc("is_moderator")).data) return null;
    return ((await db.rpc("moderation_queue")).data as unknown[] | null ?? []).flatMap((r) => { const p = row.safeParse(r); return p.success ? [p.data] : []; });
  }, []);
  useEffect(() => { let on = true; void load().catch(() => null).then((r) => { if (on) setRows(r); }); return () => { on = false; }; }, [load]);
  if (!rows) return null;
  const act = async (id: string, action: "approve" | "hide" | "delete") => {
    const { error } = await supabase()!.rpc("moderate", { p_config: id, p_action: action });
    setFailed(Boolean(error)); setConfirm(null);
    if (!error) { setRows(await load().catch(() => rows)); onChange(); }
  };
  return (
    <Card title={t("mod.title", { n: rows.length })}>
      {!rows.length && <p className="text-mute">{t("mod.empty")}</p>}
      <ul className="divide-y divide-line">{rows.map((r) => <li key={r.id} className="space-y-3 py-4">
        <div><b className="break-words">{r.title}</b><p className="text-sm text-mute">{r.nickname} · {t(r.hidden ? "mod.hidden" : "mod.visible")}</p></div>
        {r.description && <p className="break-words text-lav">{r.description}</p>}
        <p className="text-sm text-warn">{Object.entries(r.reports).map(([k, n]) => `${td(`rep.${k}`)}: ${n}`).join(" · ")}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="chip" onClick={() => void act(r.id, "approve")}>{t("mod.approve")}</button>
          {!r.hidden && <button type="button" className="chip" onClick={() => void act(r.id, "hide")}>{t("mod.hide")}</button>}
          <button type="button" className="chip text-err!" onClick={() => (confirm === r.id ? void act(r.id, "delete") : setConfirm(r.id))}>{t(confirm === r.id ? "mod.confirm" : "his.delete")}</button>
        </div></li>)}</ul>
      {failed && <p role="alert" className="mt-3 text-err">{t("com.failed")}</p>}
    </Card>
  );
}
