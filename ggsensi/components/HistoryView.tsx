"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Copy, Download, RotateCcw, Star, Trash2, Upload } from "lucide-react";
import { getWeapon } from "@/data/weapons";
import { sessionStats } from "@/lib/engine/calibrationEngine";
import { grounding } from "@/lib/engine/confidenceEstimator";
import { signed } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { download } from "@/lib/sharing/image";
import { deleteConfig, exportConfigs, importConfigs, saveConfig, saveVersion, useConfigs } from "@/lib/storage/configs";
import { useCell } from "@/lib/storage/local";
import { activeConfig } from "@/lib/storage/settings";
import { COMPONENTS, type SavedConfig, type Session } from "@/lib/validation/schemas";
import { LineChart } from "./art";
import { NoConfig } from "./results/Results";
import { Card, Notice, PageTitle, cx } from "./ui";

const COLORS = ["#c084fc", "#38bdf8", "#22c55e", "#f59e0b", "#f472b6", "#ddd6fe"];
/** Versions carry their parent's sessions, so each one is counted once. */
export function uniqueSessions(configs: SavedConfig[]): Session[] {
  const out: Session[] = [];
  for (const c of [...configs].reverse()) {
    const own = c.parentId && configs.some((p) => p.id === c.parentId) ? c.state.sessions.slice(configs.find((p) => p.id === c.parentId)!.state.sessions.length) : c.state.sessions;
    out.push(...own);
  }
  return out;
}
function Bars({ title, groups }: { title: string; groups: [string, Session[]][] }) {
  const { t } = useT();
  return <Card title={title}><ul className="space-y-3">{groups.map(([name, ss]) => { const valid = ss.reduce((a, s) => a + s.attempts - s.invalid, 0), head = ss.reduce((a, s) => a + s.head, 0), p = valid ? Math.round((head / valid) * 100) : 0; return <li key={name}><div className="flex justify-between text-sm"><b>{name}</b><span className="num text-mute">{t("his.bar", { p, n: valid })}</span></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-[#2a2340]"><div className="h-full bg-electric" style={{ width: `${p}%` }} /></div></li>; })}</ul></Card>;
}
export function HistoryView() {
  const { t, td, locale } = useT();
  const configs = useConfigs(), active = useCell(activeConfig);
  const file = useRef<HTMLInputElement>(null);
  const [sel, setSel] = useState<string[]>([]), [note, setNote] = useState<{ ok: boolean; text: string } | null>(null), [confirm, setConfirm] = useState<string | null>(null), [group, setGroup] = useState("");
  if (!configs) return <PageTitle title={t("nav.history")} sub={t("his.sub")} />;
  const sessions = uniqueSessions(configs);
  const by = (f: (s: Session) => string): [string, Session[]][] => { const m = new Map<string, Session[]>(); for (const s of sessions) m.set(f(s), [...(m.get(f(s)) ?? []), s]); return [...m]; };
  const series = by((s) => `${getWeapon(s.weapon).name} · ${td(`comp.${s.component}`)} · ${td(`opt.distance.${s.distance}`)}`);
  const shown = series.find(([k]) => k === group) ?? series[0];
  const best = sessions.reduce<Session | null>((b, s) => (!b || sessionStats(s).headRate > sessionStats(b).headRate ? s : b), null);
  const chain = [...configs].reverse().slice(-12);
  const pair = sel.map((id) => configs.find((c) => c.id === id)).filter((c) => c !== undefined);
  const when = (c: SavedConfig) => new Date(c.createdAt).toLocaleDateString(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-2)));
  return (
    <div className="space-y-6">
      <PageTitle title={t("nav.history")} sub={t("his.sub")} />
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn" disabled={!configs.length} onClick={() => download(new Blob([exportConfigs(configs)], { type: "application/json" }), "ggsensi.json")}><Download size={18} aria-hidden />{t("his.export")}</button>
        <button type="button" className="btn" onClick={() => file.current?.click()}><Upload size={18} aria-hidden />{t("his.import")}</button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label={t("his.import")} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { setNote({ ok: true, text: t("his.imported", { n: await importConfigs(await f.text()) }) }); } catch { setNote({ ok: false, text: t("his.badFile") }); } }} />
      </div>
      {note && <Notice tone={note.ok ? "ok" : "error"}>{note.text}</Notice>}
      {!configs.length && <NoConfig />}
      {pair.length === 2 && <Card title={t("his.compare")} className="animate-rise"><table className="w-full text-left"><thead className="text-sm text-mute"><tr><th /><th className="py-1 font-medium">{pair[0]!.name}<br />{when(pair[0]!)}</th><th className="font-medium">{pair[1]!.name}<br />{when(pair[1]!)}</th><th /></tr></thead><tbody>
        {COMPONENTS.map((c) => { const [a, b] = [pair[0]!.values[c], pair[1]!.values[c]]; return <tr key={c} className="border-t border-line"><th className="py-2 font-medium">{td(`comp.${c}`)}</th><td className="num">{a}</td><td className="num">{b}</td><td className={cx("num text-right", a === b ? "text-mute" : "text-glow")}>{a === b ? "=" : signed(b - a)}</td></tr>; })}</tbody></table></Card>}
      {configs.length > 0 && <p className="text-sm text-mute">{t("his.selectTwo")}</p>}
      <ul className="space-y-3">
        {configs.map((c) => <li key={c.id} className={cx("card", sel.includes(c.id) && "border-glow!")}>
          <div className="flex items-start gap-3">
            <input type="checkbox" className="mt-3 size-5 shrink-0 accent-violet" aria-label={t("his.select", { name: c.name })} checked={sel.includes(c.id)} onChange={() => toggle(c.id)} />
            <div className="min-w-0 flex-1">
              <input aria-label={t("his.rename")} defaultValue={c.name} maxLength={60} className="w-full rounded-lg bg-transparent py-1.5 font-display text-lg font-semibold hover:bg-bg2 focus:bg-bg2" onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== c.name) void saveConfig({ ...c, name }); else e.target.value = c.name; }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
              <p className="text-sm text-mute">{when(c)} · {td(`ground.${grounding(c.state)}`)}{c.id === (active ?? configs[0]!.id) && ` · ${t("his.current")}`}</p>
              <p className="text-sm text-lav">{c.state.input.weapons.map((w) => getWeapon(w.id).name).join(" · ")}</p>
              <p className="num mt-1 text-sm">{COMPONENTS.map((k) => c.values[k]).join(" / ")}</p>
              {c.feedback.length > 0 && <p className="mt-1 text-sm text-mute">“{c.feedback.at(-1)}”</p>}
            </div>
            <button type="button" className="grid size-11 shrink-0 place-items-center" aria-label={t("his.favorite")} aria-pressed={c.favorite} onClick={() => void saveConfig({ ...c, favorite: !c.favorite })}><Star size={20} className={c.favorite ? "fill-warn text-warn" : "text-mute"} /></button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href={`/resultados?id=${c.id}`} className="btn">{t("his.open")}</Link>
            <button type="button" className="btn" onClick={() => activeConfig.set(c.id)}><RotateCcw size={17} aria-hidden />{t("his.restore")}</button>
            <button type="button" className="btn" aria-label={t("his.duplicate")} onClick={() => void saveVersion(c.state, `${c.name} (2)`, null)}><Copy size={17} /></button>
            {confirm === c.id ? <><button type="button" className="btn text-err" onClick={() => void deleteConfig(c.id)}>{t("his.confirm")}</button><button type="button" className="btn" onClick={() => setConfirm(null)}>{t("form.cancel")}</button></> : <button type="button" className="btn" aria-label={t("his.delete")} onClick={() => setConfirm(c.id)}><Trash2 size={17} /></button>}
            <span role="group" aria-label={t("his.rating")} className="ml-auto flex">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n}/5`} aria-pressed={(c.rating ?? 0) >= n} className="grid h-11 w-8 place-items-center" onClick={() => void saveConfig({ ...c, rating: c.rating === n ? null : n })}><span className={cx("size-3 rotate-45", (c.rating ?? 0) >= n ? "bg-glow" : "bg-[#3a3155]")} /></button>)}</span>
          </div></li>)}
      </ul>
      {configs.length > 1 && <Card title={t("his.values")}><LineChart label={t("his.values")} max={200} labels={chain.map(when)} series={COMPONENTS.map((c, i) => ({ name: td(`comp.${c}`), color: COLORS[i]!, points: chain.map((x) => x.values[c]) }))} /></Card>}
      {shown ? <><Card title={t("his.progress")}><p className="mb-3 text-sm text-mute">{t("his.noMix")}</p>
        {series.length > 1 && <select aria-label={t("his.scenario")} className="field mb-4" value={shown[0]} onChange={(e) => setGroup(e.target.value)}>{series.map(([k]) => <option key={k}>{k}</option>)}</select>}
        <LineChart label={shown[0]} max={100} labels={shown[1].map((s, i) => `${i + 1}ª · ${s.value}`)} series={[{ name: t("cal.s.head"), color: COLORS[0]!, points: shown[1].map((s) => Math.round(sessionStats(s).headRate * 100)) }]} />
        <p className="mt-3 text-sm text-lav">{t("his.totals", { n: sessions.length })} {best && t("his.best", { p: Math.round(sessionStats(best).headRate * 100), n: best.attempts - best.invalid, weapon: getWeapon(best.weapon).name })}</p></Card>
        <div className="grid gap-4 md:grid-cols-2"><Bars title={t("his.byWeapon")} groups={by((s) => getWeapon(s.weapon).name)} /><Bars title={t("his.byDistance")} groups={by((s) => td(`opt.distance.${s.distance}`))} /></div><p className="text-sm text-mute">{t("his.mixWarning")}</p></>
        : configs.length > 0 && <Notice>{t("his.noSessions")} <Link href="/calibrar" className="underline underline-offset-4">{t("nav.calibrate")}</Link></Notice>}
    </div>
  );
}
