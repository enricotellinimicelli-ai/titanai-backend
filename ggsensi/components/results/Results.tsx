"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BadgeCheck, Copy, Crosshair, Eye, MessageCircleWarning, ScanEye, Telescope, Undo2, ZoomIn } from "lucide-react";
import { getWeapon } from "@/data/weapons";
import { grounding } from "@/lib/engine/confidenceEstimator";
import { adviseDpi } from "@/lib/engine/dpiAdvisor";
import { recommendHud } from "@/lib/engine/hudRecommendation";
import { compute, setManual, signed } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { saveConfig, saveVersion, useConfigs } from "@/lib/storage/configs";
import { useCell } from "@/lib/storage/local";
import { activeConfig } from "@/lib/storage/settings";
import { COMPONENTS, type Component, type SavedConfig } from "@/lib/validation/schemas";
import { Card, Empty, Notice, PageTitle, SliderField, cx } from "@/components/ui";
import { AnalysisCard } from "./AnalysisCard";
import { FeedbackPanel } from "./FeedbackPanel";
import { ConflictList } from "./ProposalView";
import { ShareBar } from "./ShareBar";

const ICONS: Record<Component, typeof Eye> = { general: Crosshair, redDot: ScanEye, scope2x: ZoomIn, scope4x: ZoomIn, sniper: Telescope, freeLook: Eye };

export function useCurrentConfig(): { configs: SavedConfig[] | null; config: SavedConfig | null } {
  const configs = useConfigs(), active = useCell(activeConfig), id = useSearchParams().get("id") ?? active;
  return { configs, config: configs?.find((c) => c.id === id) ?? configs?.[0] ?? null };
}
export function NoConfig() {
  const { t } = useT();
  return <Empty title={t("empty.config")} text={t("empty.config.sub")}><Link href="/gerar" className="btn btn-primary">{t("home.cta")}</Link></Empty>;
}

export function Results() {
  const { configs, config } = useCurrentConfig();
  const { t } = useT();
  if (!configs) return <p role="status" className="text-mute">{t("app.loading")}</p>;
  if (!config) return <NoConfig />;
  return <View key={config.id} config={config} parent={configs.find((c) => c.id === config.parentId) ?? null} />;
}

function View({ config, parent }: { config: SavedConfig; parent: SavedConfig | null }) {
  const { t, td, msg, locale } = useT();
  const router = useRouter();
  const [feedback, setFeedback] = useState(false), [edit, setEdit] = useState<Component | null>(null), [draft, setDraft] = useState(0), [copied, setCopied] = useState<Component | null>(null);
  const { input } = config.state;
  const r = compute(config.state), dpi = adviseDpi(input), hud = recommendHud(input), level = grounding(config.state);
  const prev = parent?.values ?? config.previous;
  const open = (c: SavedConfig) => { activeConfig.set(c.id); setFeedback(false); router.replace(`/resultados?id=${c.id}`); scrollTo({ top: 0 }); };
  const saveManual = async (c: Component) => { if (draft !== config.values[c]) open(await saveVersion(setManual(config.state, c, draft), config.name, config)); setEdit(null); };

  return (
    <div className="space-y-6">
      <PageTitle title={t("res.title")}>
        <p className="mt-2 text-lav">{[`${input.device.brand} ${input.device.model}`.trim(), td(`opt.platform.${input.platform}`), td(`opt.drag.${input.player.drag}`), td(`opt.style.${input.player.style}`), td(`opt.calcMode.${input.calcMode}`)].filter(Boolean).join(" · ")}</p>
        <ul className="mt-3 flex flex-wrap gap-2">{input.weapons.map((w) => <li key={w.id} className={cx("rounded-lg px-2.5 py-1 text-sm font-semibold", w.id === input.priority ? "bg-deep text-white" : "bg-card text-lav")}>{getWeapon(w.id).name}</li>)}</ul>
      </PageTitle>

      <Notice tone={level === "initial" ? "info" : "ok"}><b>{td(`ground.${level}`)}</b><p>{td(`ground.${level}.sub`)}</p></Notice>
      <ConflictList conflicts={r.conflicts} />

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {COMPONENTS.map((c, i) => { const Icon = ICONS[c], v = r.values[c], d = prev ? v - prev[c] : 0; return (
          <li key={c} className="card animate-rise" style={{ animationDelay: `${i * 45}ms` }}>
            <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><Icon size={19} className="text-glow" aria-hidden />{td(`comp.${c}`)}</h2>
              <button type="button" className="-m-2 grid size-11 place-items-center text-mute hover:text-ink" aria-label={`${t("share.copy")} ${td(`comp.${c}`)}`} onClick={() => void navigator.clipboard.writeText(String(v)).then(() => setCopied(c)).catch(() => undefined)}>{copied === c ? <BadgeCheck size={19} className="animate-pop text-ok" /> : <Copy size={18} />}</button></div>
            {edit === c ? <div className="mt-2 space-y-2"><SliderField label={t("res.newValue")} value={draft} onChange={setDraft} /><div className="flex gap-2"><button type="button" className="btn btn-primary flex-1" onClick={() => void saveManual(c)}>{t("form.save")}</button><button type="button" className="btn" onClick={() => setEdit(null)}>{t("form.cancel")}</button></div></div> : <>
              <p className="my-2 flex items-baseline gap-3"><span className="num text-6xl font-bold tracking-tighter" data-testid={`value-${c}`}>{v}</span>{prev && <span className={cx("num text-sm", d ? "text-glow" : "text-mute")}>{d ? t("res.delta", { delta: signed(d), before: prev[c] }) : t("res.same")}</span>}</p>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#2a2340]"><div className="h-full rounded-full bg-linear-to-r from-deep to-glow" style={{ width: `${v / 2}%` }} /></div>
              <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm text-lav">{t("res.why")}</summary><ul className="space-y-1.5 text-sm text-mute">{r.explanations[c].map((m) => <li key={m.key}>{msg(m)}</li>)}</ul>
                <button type="button" className="mt-1 min-h-11 text-sm text-glow underline underline-offset-4" onClick={() => { setDraft(v); setEdit(c); }}>{t("res.manual")}</button></details>
            </>}
          </li>); })}
      </ul>

      {feedback ? <FeedbackPanel config={config} onApplied={open} onClose={() => setFeedback(false)} />
        : <button type="button" className="btn btn-primary min-h-16! w-full text-lg!" onClick={() => setFeedback(true)}><MessageCircleWarning aria-hidden />{t("fb.open")}</button>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Link href={`/calibrar?id=${config.id}`} className="btn">{t("res.calibrate")}</Link>
        <Link href="/historico" className="btn">{t("res.compare")}</Link>
        <Link href="/assistente" className="btn">{t("res.talk")}</Link>
        <Link href="/gerar" className="btn">{t("res.new")}</Link>
        {parent && <button type="button" className="btn" onClick={() => open(parent)}><Undo2 size={18} aria-hidden />{t("res.undo")}</button>}
        {!config.state.validated && <button type="button" className="btn" onClick={() => void saveConfig({ ...config, state: { ...config.state, validated: true } })}><BadgeCheck size={18} aria-hidden />{t("res.validate")}</button>}
      </div>

      {input.calcMode === "individual" && input.weapons.length > 1 && <Card title={t("res.perWeapon")}><p className="mb-3 text-sm text-mute">{t("res.perWeapon.sub")}</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-mute"><th className="py-2 pr-3 font-medium">{t("share.weapons")}</th>{COMPONENTS.map((c) => <th key={c} className="px-2 font-medium">{td(`comp.${c}`)}</th>)}</tr></thead>
        <tbody>{r.perWeapon.map((p) => <tr key={p.weapon} className="border-t border-line"><th className="py-2.5 pr-3 font-semibold">{getWeapon(p.weapon).name}</th>{COMPONENTS.map((c) => <td key={c} className={cx("num px-2", c === p.primary && "font-bold text-glow")}>{p.values[c]}</td>)}</tr>)}</tbody></table></div></Card>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title={t("res.why.title")}><ul className="space-y-2 text-lav">
          <li>{td(`why.summary.${config.state.sources.general ?? "heuristic"}`)}</li><li>{t("why.device")}</li><li>{t(input.calcMode === "combined" ? "why.combined" : "why.individual", { weapon: getWeapon(input.priority).name })}</li>
        </ul><Link href="/metodologia" className="mt-3 inline-block min-h-11 py-2 text-glow underline underline-offset-4">{t("nav.method")}</Link></Card>
        <Card title={t(dpi.kind === "emulator" ? "dpi.titleMouse" : "dpi.title")}><ul className="space-y-2 text-lav">{dpi.notes.map((n) => <li key={n.key}>{msg(n)}</li>)}{dpi.range && <li>{t("dpi.range", { original: input.device.smallestWidth!, min: dpi.range[0], max: dpi.range[1] })}</li>}</ul></Card>
        <Card title={t("nav.hud")}><p className="mb-2">{t("hud.fireSize")}: <b className="num text-xl">{hud.fireSize}%</b></p><ul className="space-y-2 text-lav">{hud.notes.map((n) => <li key={n.key}>{msg(n)}</li>)}</ul><Link href="/hud" className="btn mt-3">{t("hud.open")}</Link></Card>
        <Card title={t("train.title")}><ol className="list-decimal space-y-2 pl-5 text-lav"><li>{td(`train.goal.${input.player.goal}`)}</li>{[...new Set(input.weapons.map((w) => getWeapon(w.id).category))].map((c) => <li key={c}><b>{td(`wpf.${c}`)}:</b> {td(`train.${c}`)}</li>)}<li>{t("train.log")}</li></ol></Card>
      </div>
      <AnalysisCard config={config} />
      <ShareBar config={config} />
      <p className="text-sm text-mute">{t("res.disclaimer", { version: config.algorithm, date: new Date(config.createdAt).toLocaleString(locale) })}</p>
    </div>
  );
}
