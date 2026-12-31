"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { cloudConfigured, supabase } from "@/lib/auth/client";
import { useUser } from "@/lib/auth/useUser";
import { useT } from "@/lib/i18n";
import { useConfigs } from "@/lib/storage/configs";
import { useModerator } from "./community/Dashboard";
import { uniqueSessions } from "./HistoryView";
import { MORE } from "./Shell";
import { Card, Notice, PageTitle, TextField } from "./ui";

export function Profile() {
  const { t } = useT();
  const configs = useConfigs(), user = useUser(), failed = useSearchParams().has("erro");
  const stats = configs && ([["prof.configs", configs.length], ["prof.sessions", uniqueSessions(configs).length], ["prof.favorites", configs.filter((c) => c.favorite).length]] as const);
  return (
    <div className="space-y-6">
      <PageTitle title={t("nav.profile")} sub={t("prof.sub")} />
      {stats && <dl className="grid grid-cols-3 gap-3">{stats.map(([k, v]) => <div key={k} className="card"><dt className="text-sm text-mute">{t(k)}</dt><dd className="num text-3xl font-bold">{v}</dd></div>)}</dl>}
      {failed && <Notice tone="error">{t("prof.loginFailed")}</Notice>}
      {!cloudConfigured ? <Notice>{t("prof.off")}</Notice> : user === undefined ? <p className="text-mute">{t("app.loading")}</p> : user ? <Account id={user.id} email={user.email ?? ""} /> : <SignIn />}
      <nav aria-label={t("prof.more")} className="lg:hidden"><ul className="card divide-y divide-line py-1!">{MORE.map(([h, k, Icon]) => <li key={h}><Link href={h} className="flex min-h-13 items-center gap-3"><Icon size={20} className="text-glow" aria-hidden />{t(k)}</Link></li>)}</ul></nav>
    </div>
  );
}
const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "1", EMAIL = process.env.NEXT_PUBLIC_EMAIL_LOGIN === "1";
function SignIn() {
  const { t } = useT();
  const [email, setEmail] = useState(""), [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const redirectTo = () => `${location.origin}/auth/callback`;
  if (!GOOGLE && !EMAIL) return <Notice>{t("prof.off")}</Notice>;
  return <Card title={t("prof.signIn")}><div className="space-y-4"><p className="text-mute">{t(EMAIL ? "prof.signIn.sub" : "prof.signIn.google")}</p>
    {GOOGLE && <button type="button" className="btn w-full" onClick={() => void supabase()!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } }).then(({ error }) => { if (error) setNote({ ok: false, text: t("prof.loginFailed") }); })}>{t("prof.google")}</button>}
    {EMAIL && <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const { error } = await supabase()!.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } }); setNote(error ? { ok: false, text: t("prof.loginFailed") } : { ok: true, text: t("prof.sent") }); }}>
      <label className="block space-y-1.5"><span className="font-medium">{t("prof.email")}</span><input type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} /></label><button className="btn btn-primary w-full">{t("prof.magic")}</button></form>}
    {note && <Notice tone={note.ok ? "ok" : "error"}>{note.text}</Notice>}<p className="text-sm text-mute">{t("prof.garena")}</p></div></Card>;
}
function Account({ id, email }: { id: string; email: string }) {
  const moderator = useModerator(id);
  const { t, locale } = useT();
  const [nick, setNick] = useState(""), [links, setLinks] = useState<{ slug: string; created_at: string }[]>([]), [note, setNote] = useState<{ ok: boolean; text: string } | null>(null), [confirm, setConfirm] = useState(false);
  useEffect(() => {
    let on = true;
    void Promise.all([supabase()!.from("profiles").select("nickname").eq("id", id).maybeSingle(), supabase()!.from("share_links").select("slug, created_at").order("created_at", { ascending: false })]).then(([p, l]) => { if (on) { setNick(p.data?.nickname ?? ""); setLinks(l.data ?? []); } });
    return () => { on = false; };
  }, [id]);
  const tell = (error: unknown, ok: string) => setNote(error ? { ok: false, text: t("com.failed") } : { ok: true, text: ok });
  return <Card title={t("prof.account")}><div className="space-y-5"><p className="text-mute">{email}</p>
    {moderator && <Link href="/painel" prefetch={false} className="btn w-full">{t("dash.open")}</Link>}
    <TextField label={t("prof.nick")} hint={t("prof.nick.hint")} value={nick} onChange={setNick} max={24} />
    <button type="button" className="btn btn-primary" disabled={nick.trim().length < 2} onClick={async () => tell((await supabase()!.from("profiles").upsert({ id, nickname: nick.trim() })).error, t("prof.saved"))}>{t("form.save")}</button>
    {links.length > 0 && <div><h3 className="mb-2 font-semibold">{t("prof.links")}</h3><ul className="divide-y divide-line">{links.map((l) => <li key={l.slug} className="flex items-center justify-between py-2"><Link className="underline underline-offset-4" href={`/s?c=${l.slug}`}>{new Date(l.created_at).toLocaleString(locale)}</Link><button type="button" className="btn" onClick={async () => { const { error } = await supabase()!.from("share_links").delete().eq("slug", l.slug); if (!error) setLinks(links.filter((x) => x.slug !== l.slug)); tell(error, t("prof.revoked")); }}>{t("prof.revoke")}</button></li>)}</ul></div>}
    {note && <Notice tone={note.ok ? "ok" : "error"}>{note.text}</Notice>}
    <div className="flex flex-wrap gap-3"><button type="button" className="btn" onClick={() => void supabase()!.auth.signOut()}>{t("prof.signOut")}</button>
      {confirm ? <button type="button" className="btn text-err" onClick={async () => { const r = await fetch("/api/account", { method: "DELETE" }).catch(() => null); if (r?.ok) await supabase()!.auth.signOut({ scope: "local" }); else tell(true, ""); }}>{t("prof.deleteConfirm")}</button> : <button type="button" className="btn" onClick={() => setConfirm(true)}>{t("prof.delete")}</button>}</div></div></Card>;
}
