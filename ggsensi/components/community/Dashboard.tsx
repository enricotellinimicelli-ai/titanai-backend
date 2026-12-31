"use client";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/lib/auth/client";
import { useUser } from "@/lib/auth/useUser";
import { useT } from "@/lib/i18n";
import { Card, Notice, PageTitle } from "../ui";

const schema = z.object({
  accounts: z.number(),
  days: z.array(z.object({ day: z.string(), guests: z.number(), members: z.number(), returning: z.number(), generations: z.number(), ai: z.number() })),
  people: z.array(z.object({ id: z.string(), nickname: z.string().nullable(), email: z.string().nullable(), joined: z.string(), last_login: z.string().nullable(), last_visit: z.string().nullable(), visit_days: z.number(), posts: z.number() })),
});
type Overview = z.infer<typeof schema>;

/** The database refuses anyone who is not a moderator, so nothing here depends on hiding the page. */
export function Dashboard() {
  const { t, locale } = useT();
  const user = useUser(), id = user?.id;
  const [data, setData] = useState<Overview | "denied" | "failed" | null>(null), [busy, setBusy] = useState(false);
  const load = useCallback(async (): Promise<Overview | "denied" | "failed"> => {
    const { data: raw, error } = await supabase()!.rpc("admin_overview");
    if (error) return error.message.includes("forbidden") ? "denied" : "failed";
    const p = schema.safeParse(raw);
    return p.success ? p.data : "failed";
  }, []);
  useEffect(() => { if (!id) return; let on = true; void load().catch(() => "failed" as const).then((r) => { if (on) setData(r); }); return () => { on = false; }; }, [id, load]);

  const title = <PageTitle title={t("dash.title")} sub={t("dash.sub")} />;
  if (user === null) return <>{title}<Notice tone="warn">{t("dash.denied")}</Notice></>;
  if (!data || !user) return <>{title}<p className="text-mute">{t("app.loading")}</p></>;
  if (typeof data === "string") return <>{title}<Notice tone={data === "denied" ? "warn" : "error"}>{t(data === "denied" ? "dash.denied" : "com.failed")}</Notice></>;
  const when = (iso: string) => new Date(iso).toLocaleString(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  // Plain dates carry no time zone; reading them as UTC keeps the day from shifting.
  const date = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString(locale, { day: "2-digit", month: "2-digit", timeZone: "UTC" });
  const today = data.days[0];
  const totals = [["dash.accounts", data.accounts], ["dash.today", today ? today.guests + today.members : 0], ["dash.generations", today?.generations ?? 0]] as const;
  return (
    <div className="space-y-6">
      {title}
      <dl className="grid grid-cols-3 gap-3">{totals.map(([k, v]) => <div key={k} className="card flex flex-col justify-between"><dt className="text-sm text-mute">{t(k)}</dt><dd className="num text-3xl font-bold">{v}</dd></div>)}</dl>
      <Card title={t("dash.logins")} action={<button type="button" className="btn" disabled={busy} onClick={async () => { setBusy(true); setData(await load().catch(() => "failed" as const)); setBusy(false); }}><RefreshCw size={17} aria-hidden />{t("dash.refresh")}</button>}>
        <ul className="divide-y divide-line">{data.people.map((p) => <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3.5">
          <div className="min-w-0"><b className="break-words">{p.nickname ?? t("dash.noNick")}</b><p className="break-all text-sm text-mute">{p.email}</p></div>
          <div className="text-sm text-lav"><p>{t("dash.lastLogin", { when: p.last_login ? when(p.last_login) : "—" })}</p>
            <p className="text-mute">{[t("dash.joined", { when: when(p.joined) }), p.last_visit && t("dash.lastVisit", { when: date(p.last_visit) }), p.visit_days > 1 && t("dash.visitDays", { n: p.visit_days }), t("dash.posts", { n: p.posts })].filter(Boolean).join(" · ")}</p></div>
        </li>)}</ul>
      </Card>
      <Card title={t("dash.week")}>
        <table className="w-full text-left text-sm"><thead className="text-mute"><tr>{(["dash.day", "dash.new", "dash.returning", "dash.gen", "dash.ai"] as const).map((k, i) => <th key={k} scope="col" className={i ? "pb-2 pl-2 text-right font-medium" : "pb-2 font-medium"}>{t(k)}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{data.days.map((d) => <tr key={d.day}><th scope="row" className="py-2.5 font-medium">{date(d.day)}</th>{[d.guests + d.members - d.returning, d.returning, d.generations, d.ai].map((n, i) => <td key={i} className="num pl-2 text-right">{n}</td>)}</tr>)}</tbody></table>
        <p className="mt-3 text-sm text-mute">{t("dash.note")}</p>
      </Card>
    </div>
  );
}
/** Shown only to moderators; everyone else gets nothing. */
export function useModerator(id: string) {
  const [yes, setYes] = useState(false);
  useEffect(() => { let on = true; void supabase()!.rpc("is_moderator").then(({ data }) => { if (on) setYes(data === true); }); return () => { on = false; }; }, [id]);
  return yes;
}
