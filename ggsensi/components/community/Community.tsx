"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { WEAPONS, getWeapon } from "@/data/weapons";
import { cloudConfigured, supabase } from "@/lib/auth/client";
import { useUser } from "@/lib/auth/useUser";
import { useT } from "@/lib/i18n";
import { draftCell } from "@/lib/storage/settings";
import { COMPONENTS, OPTIONS, valuesSchema, weaponIdSchema, type SavedConfig } from "@/lib/validation/schemas";
import { Moderation } from "./Moderation";
import { useCurrentConfig } from "../results/Results";
import { Card, Empty, Notice, PageTitle, TextField } from "../ui";

const post = z.object({
  id: z.string(), title: z.string(), description: z.string(), brand: z.string(), device: z.string(), weapons: z.array(weaponIdSchema), drag: z.string(), fingers: z.number(), mode: z.string(), tier: z.string(),
  values: valuesSchema, nickname: z.string(), mine: z.boolean().nullable(), rating_count: z.number(), rating_avg: z.number(), score: z.number(), useful_count: z.number(), like_count: z.number(), created_at: z.string(),
});
type Post = z.infer<typeof post>;
const TIERS = ["low", "medium", "high", "veryHigh"] as const;
const SORTS = ["score", "rating_count", "useful_count", "like_count", "created_at"] as const;
type Filters = { weapon: string; drag: string; fingers: string; mode: string; tier: string; device: string };
const NONE: Filters = { weapon: "", drag: "", fingers: "", mode: "", tier: "", device: "" };
export const tierOf = (g: number) => (g < 120 ? "low" : g < 158 ? "medium" : g <= 183 ? "high" : "veryHigh");

function Off() { const { t } = useT(); return <Empty title={t("com.off")} text={t("com.off.sub")}><Link href="/gerar" className="btn btn-primary">{t("home.cta")}</Link></Empty>; }

export function Community() {
  const { t } = useT();
  return <><PageTitle title={t("nav.community")} sub={t("com.sub")} />{cloudConfigured ? <Feed initial="created_at" publish /> : <Off />}</>;
}
export function Ranking() {
  const { t } = useT();
  return <><PageTitle title={t("nav.ranking")} sub={t("rank.sub")} />{cloudConfigured ? <Feed initial="score" numbered /> : <Off />}</>;
}

function Feed({ initial, publish, numbered }: { initial: (typeof SORTS)[number]; publish?: boolean; numbered?: boolean }) {
  const { t, td } = useT();
  const user = useUser();
  const [f, setF] = useState(NONE), [sort, setSort] = useState(initial), [saved, setSaved] = useState(false), [posts, setPosts] = useState<Post[] | null>(null), [failed, setFailed] = useState(false), [version, bump] = useState(0);
  const [mine, setMine] = useState<{ likes: string[]; saves: string[] }>({ likes: [], saves: [] });
  const reload = useCallback(() => bump((v) => v + 1), []);
  useEffect(() => {
    let on = true;
    (async () => {
      const db = supabase()!;
      const [likes, saves] = user ? await Promise.all([db.from("likes").select("config"), db.from("saves").select("config")]) : [{ data: [] }, { data: [] }];
      const ids = { likes: (likes.data ?? []).map((x) => x.config as string), saves: (saves.data ?? []).map((x) => x.config as string) };
      let q = db.from("config_ranking").select("*").order(sort, { ascending: false }).limit(50);
      if (numbered) q = q.gt("rating_count", 0);
      if (f.weapon) q = q.contains("weapons", [f.weapon]);
      if (f.drag) q = q.eq("drag", f.drag);
      if (f.fingers) q = q.eq("fingers", Number(f.fingers));
      if (f.mode) q = q.eq("mode", f.mode);
      if (f.tier) q = q.eq("tier", f.tier);
      const dev = f.device.replace(/[^\p{L}\p{N} +-]/gu, "").trim();
      if (dev) q = q.or(`brand.ilike.*${dev}*,device.ilike.*${dev}*`);
      if (saved) q = q.in("id", ids.saves);
      const { data, error } = await q;
      if (!on) return;
      setFailed(Boolean(error)); setMine(ids);
      setPosts((data ?? []).flatMap((d) => { const p = post.safeParse(d); return p.success ? [p.data] : []; }));
    })().catch(() => { if (on) { setFailed(true); setPosts([]); } });
    return () => { on = false; };
  }, [f, sort, saved, version, user, numbered]);
  const select = (k: keyof Filters, label: string, options: [string, string][]) => <label className="text-sm"><span className="text-mute">{label}</span><select className="field mt-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">{t("com.any")}</option>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>;
  const from = (g: keyof typeof OPTIONS): [string, string][] => OPTIONS[g].map((v) => [v, td(`opt.${g}.${v}`)]);
  return (
    <div className="space-y-6">
      {publish && (user ? <Publish onDone={reload} /> : user === null && <Notice>{t("com.login")} <Link href="/perfil" className="underline underline-offset-4">{t("prof.signIn")}</Link></Notice>)}
      {publish && user && <Moderation onChange={reload} />}
      <details className="card"><summary className="min-h-8 cursor-pointer font-semibold">{t("com.filters")}</summary><div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        {select("weapon", t("share.weapons"), WEAPONS.map((w) => [w.id, w.name]))}{select("drag", t("f.drag"), from("drag"))}{select("fingers", t("f.fingers"), ["2", "3", "4", "5", "6"].map((n) => [n, n]))}{select("mode", t("f.mode"), from("mode"))}{select("tier", t("f.preference"), TIERS.map((v) => [v, td(`opt.preference.${v}`)]))}
        <TextField label={t("f.deviceShort")} value={f.device} onChange={(device) => setF({ ...f, device })} max={40} /></div></details>
      <div className="flex flex-wrap gap-2">{SORTS.map((s) => <button key={s} type="button" className="chip" aria-pressed={sort === s} onClick={() => setSort(s)}>{td(`rank.${s}`)}</button>)}{user && <button type="button" className="chip" aria-pressed={saved} onClick={() => setSaved(!saved)}>{t("com.saved")}</button>}</div>
      {failed && <Notice tone="error">{t("com.failed")}</Notice>}
      {!posts ? <p role="status" className="text-mute">{t("app.loading")}</p> : !posts.length && !failed ? <Empty title={t("com.empty")} text={t(numbered ? "rank.empty.sub" : "com.empty.sub")} />
        : <ol className="grid gap-4 md:grid-cols-2">{posts.map((p, i) => <PostCard key={p.id} post={p} rank={numbered ? i + 1 : null} signedIn={Boolean(user)} liked={mine.likes.includes(p.id)} saved={mine.saves.includes(p.id)} onChange={reload} />)}</ol>}
    </div>
  );
}

function PostCard({ post: p, rank, signedIn, liked, saved, onChange }: { post: Post; rank: number | null; signedIn: boolean; liked: boolean; saved: boolean; onChange: () => void }) {
  const { t, td } = useT();
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null), [report, setReport] = useState(false);
  const db = supabase()!;
  const act = async (run: () => PromiseLike<{ error: { code?: string } | null }>, ok?: string) => { const { error } = await run(); setNote(error ? t(error.code === "23505" ? "com.already" : "com.failed") : (ok ?? null)); if (!error) onChange(); };
  const toggle = (table: "likes" | "saves", on: boolean) => act(() => (on ? db.from(table).delete().eq("config", p.id) : db.from(table).insert({ config: p.id })));
  const rate = async (stars: number, useful: boolean | null = null) => { const { data } = await db.auth.getUser(); await act(() => db.from("ratings").upsert({ config: p.id, rater: data.user?.id, stars, ...(useful === null ? {} : { useful }) }), t("com.rated")); };
  const start = () => { draftCell.set({ step: 0, data: { current: p.values, weapons: p.weapons.map((id) => ({ id })), priority: p.weapons[0] } }); router.push("/gerar"); };
  return (
    <li className="card space-y-3">
      <div className="flex items-start gap-3">{rank && <b className="num text-3xl text-glow">{rank}</b>}<div className="min-w-0"><h2 className="break-words font-semibold">{p.title}</h2><p className="text-sm text-mute">{p.nickname} · {[p.brand, p.device].filter(Boolean).join(" ") || t("form.unknown")} · {td(`opt.drag.${p.drag}`)} · {t("com.fingers", { n: p.fingers })}</p></div></div>
      <p className="text-sm text-glow">{p.weapons.map((w) => getWeapon(w).name).join(" · ")}</p>
      {p.description && <p className="break-words text-lav">{p.description}</p>}
      <dl className="grid grid-cols-3 gap-2">{COMPONENTS.map((c) => <div key={c}><dt className="text-sm text-mute">{td(`comp.${c}`)}</dt><dd className="num text-lg font-bold">{p.values[c]}</dd></div>)}</dl>
      <p className="text-sm text-mute">{p.rating_count ? t("com.rating", { avg: p.rating_avg.toFixed(1), n: p.rating_count }) : t("com.noRating")} · {t("com.counts", { likes: p.like_count, useful: p.useful_count })}</p>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn" onClick={start}>{t("com.use")}</button>
        {signedIn && <><button type="button" className="chip" aria-pressed={liked} onClick={() => void toggle("likes", liked)}>{t("com.like")}</button><button type="button" className="chip" aria-pressed={saved} onClick={() => void toggle("saves", saved)}>{t("com.save")}</button>
          {p.mine ? <button type="button" className="chip text-err!" onClick={() => void act(() => db.from("public_configs").delete().eq("id", p.id))}>{t("his.delete")}</button> : <button type="button" className="chip" onClick={() => setReport(!report)}>{t("com.report")}</button>}</>}</div>
      {signedIn && !p.mine && <div role="group" aria-label={t("com.rate")} className="flex flex-wrap items-center gap-1 text-sm"><span className="text-mute">{t("com.rate")}</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="grid size-11 place-items-center rounded-lg font-bold hover:bg-surface" onClick={() => void rate(n)}>{n}</button>)}<button type="button" className="chip" onClick={() => void rate(5, true)}>{t("com.useful")}</button></div>}
      {report && <div className="flex flex-wrap gap-2">{(["spam", "offensive", "false", "other"] as const).map((reason) => <button key={reason} type="button" className="chip" onClick={() => { setReport(false); void act(() => db.from("reports").insert({ config: p.id, reason }), t("com.reported")); }}>{td(`rep.${reason}`)}</button>)}</div>}
      {note && <p role="status" className="text-sm text-lav">{note}</p>}
    </li>
  );
}

function Publish({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const { config } = useCurrentConfig();
  const [open, setOpen] = useState(false), [title, setTitle] = useState(""), [description, setDescription] = useState(""), [note, setNote] = useState<string | null>(null);
  async function send(c: SavedConfig) {
    const { input } = c.state;
    const { error } = await supabase()!.from("public_configs").insert({ title: title.trim(), description: description.trim(), brand: input.device.brand, device: input.device.model, weapons: input.weapons.map((w) => w.id), drag: input.player.drag, fingers: input.player.fingers, mode: input.player.mode, tier: tierOf(c.values.general), values: c.values });
    if (error) { setNote(t(error.message.includes("rate_limit") ? "com.tooMany" : error.code === "23503" ? "com.needNick" : "com.failed")); return; }
    setOpen(false); setTitle(""); setDescription(""); setNote(t("com.published")); onDone();
  }
  if (!config) return null;
  return <Card title={t("com.publish")} action={!open && <button type="button" className="btn" onClick={() => setOpen(true)}>{config.name}</button>}>{open && <div className="space-y-4"><p className="text-sm text-mute">{t("com.publicNote")}</p><TextField label={t("com.postTitle")} value={title} onChange={setTitle} /><TextField area label={t("com.description")} value={description} onChange={setDescription} max={400} /><button type="button" className="btn btn-primary" disabled={title.trim().length < 3} onClick={() => void send(config)}>{t("com.publish")}</button></div>}{note && <p role="status" className="mt-3 text-lav">{note}</p>}</Card>;
}
