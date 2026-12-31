"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { getWeapon, scopesFor } from "@/data/weapons";
import { decide, type CalibrationDecision } from "@/lib/engine/calibrationEngine";
import { propose } from "@/lib/engine/recommendationEngine";
import { applyAdjustments, primaryComponent, setManual } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { saveVersion } from "@/lib/storage/configs";
import { sessionSchema, type SavedConfig, type Session } from "@/lib/validation/schemas";
import { FeedbackPanel } from "./results/FeedbackPanel";
import { QuickStart } from "./QuickStart";
import { useCurrentConfig } from "./results/Results";
import { ProposalView } from "./results/ProposalView";
import { Card, Choice, Notice, PageTitle, cx } from "./ui";

const COUNTS = ["below", "head", "above", "lateral", "invalid"] as const;
const ZERO = { below: 0, head: 0, above: 0, lateral: 0, invalid: 0 };

export function Calibrate() {
  const { t } = useT();
  const router = useRouter();
  const { configs, config } = useCurrentConfig();
  const [fresh, setFresh] = useState(false);
  const ready = (c: SavedConfig) => { setFresh(false); router.replace(`/calibrar?id=${c.id}`); scrollTo({ top: 0 }); };
  return <><PageTitle title={t("cal.title")} sub={t(config && !fresh ? "cal.sub" : "qs.sub")} />{!configs ? <p role="status" className="text-mute">{t("app.loading")}</p> : config && !fresh ? <><button type="button" className="btn mb-6 w-full sm:w-auto" onClick={() => setFresh(true)}>{t("qs.other")}</button><Form key={config.id} config={config} /></> : <><QuickStart onReady={ready} />{config && <button type="button" className="btn mt-3 w-full" onClick={() => setFresh(false)}>{t("form.cancel")}</button>}</>}</>;
}
function Form({ config }: { config: SavedConfig }) {
  const { t, td, msg } = useT();
  const router = useRouter();
  const { input } = config.state;
  const [weapon, setWeapon] = useState(input.priority);
  const [scope, setScope] = useState<Session["component"] | null>(null);
  const [distance, setDistance] = useState<Session["distance"]>("short"), [attempts, setAttempts] = useState<10 | 20 | 30>(20), [n, setN] = useState(ZERO);
  const [done, setDone] = useState<{ session: Session; decision: CalibrationDecision } | null>(null);
  const component = scope ?? (primaryComponent(input.weapons.find((w) => w.id === weapon)!) as Session["component"]);
  const total = COUNTS.reduce((s, k) => s + n[k], 0), left = attempts - total;
  const reset = <T,>(f: (v: T) => void) => (v: T) => { f(v); setDone(null); };

  function evaluate() {
    const p = sessionSchema.safeParse({ weapon, component, distance, attempts, ...n, value: config.values[component] });
    if (p.success) setDone({ session: p.data, decision: decide(config.state, p.data) });
  }
  async function save(mode: "record" | "adjust" | "revert") {
    if (!done) return;
    const { decision, session } = done;
    // The verdict on a manual approval survives a session that changes nothing.
    let state = { ...config.state, sessions: [...config.state.sessions, session].slice(-100) };
    if (mode === "adjust" && decision.adjustment) state = applyAdjustments(state, [decision.adjustment]);
    if (mode === "revert" && decision.revertTo !== null) state = setManual(state, session.component, decision.revertTo);
    const c = await saveVersion(state, config.name, config);
    router.push(`/resultados?id=${c.id}`);
  }
  const d = done?.decision;
  const proposal = d?.adjustment ? propose(config.state, [d.adjustment]) : null;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return (
    <div className="space-y-6">
      <FeedbackPanel config={config} onApplied={(c) => router.push(`/resultados?id=${c.id}`)} />
      <h2 className="font-display text-xl font-semibold">{t("cal.count")}</h2>
      <Choice label={t("cal.weapon")} options={input.weapons.map((w) => w.id)} value={weapon} name={(w) => getWeapon(w).name} onChange={reset((w: string) => { setWeapon(w); setScope(null); })} />
      <Choice label={t("cal.scope")} options={scopesFor(weapon)} value={component} name={(c) => `${td(c === "general" ? "wp.noScope" : `comp.${c}`)} · ${config.values[c]}`} onChange={reset(setScope)} />
      <Choice label={t("cal.distance")} options={["short", "mid", "long"] as const} value={distance} name={(v) => td(`opt.distance.${v}`)} onChange={reset(setDistance)} />
      <Choice label={t("cal.attempts")} hint={t("cal.how")} options={[10, 20, 30] as const} value={attempts} name={String} onChange={reset(setAttempts)} />
      <Card title={t("cal.results")}><ul className="divide-y divide-line">
        {COUNTS.map((k) => <li key={k} className="flex items-center justify-between gap-2 py-2"><span><b className="font-medium">{td(`cal.n.${k}`)}</b></span>
          <span className="flex items-center gap-1"><button type="button" className="btn w-11 px-0!" aria-label={`− ${td(`cal.n.${k}`)}`} disabled={!n[k]} onClick={() => reset(setN)({ ...n, [k]: n[k] - 1 })}><Minus size={18} /></button>
            <input inputMode="numeric" aria-label={td(`cal.n.${k}`)} className="field num w-14! px-1! text-center font-bold" value={n[k]} onFocus={(e) => e.target.select()} onChange={(e) => { const v = Number(e.target.value.replace(/\D/g, "")); reset(setN)({ ...n, [k]: Math.min(v, attempts) }); }} />
            <button type="button" className="btn w-11 px-0!" aria-label={`+ ${td(`cal.n.${k}`)}`} disabled={left <= 0} onClick={() => reset(setN)({ ...n, [k]: n[k] + 1 })}><Plus size={18} /></button></span></li>)}
      </ul><p role="status" className={cx("mt-3 num text-sm", left === 0 ? "text-ok" : left < 0 ? "text-err" : "text-mute")}>{left === 0 ? t("cal.sumOk") : left > 0 ? t("cal.sumLeft", { n: left }) : t("cal.sumOver", { n: -left })}</p></Card>
      {!d && <button type="button" className="btn btn-primary w-full" disabled={left !== 0} onClick={evaluate}>{t("cal.evaluate")}</button>}
      {d && <Card title={td(`cal.out.${d.outcome}`)} className="animate-rise"><div className="space-y-4" aria-live="polite">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{([["cal.s.head", pct(d.stats.headRate)], ["cal.s.interval", `${pct(d.stats.headInterval[0])}–${pct(d.stats.headInterval[1])}`], ["cal.s.vertical", d.stats.verticalError.toFixed(2)], ["cal.s.dispersion", d.stats.dispersion.toFixed(2)]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-mute">{t(k)}</dt><dd className="num text-xl font-bold">{v}</dd></div>)}</dl>
        <ul className="space-y-1.5 text-lav">{d.reasons.map((m) => <li key={m.key}>{msg(m)}</li>)}</ul>
        {proposal && <ProposalView proposal={proposal} />}
        {d.outcome === "revert" && <Notice>{t("cal.revertTo", { component: td(`comp.${component}`), value: d.revertTo! })}</Notice>}
        <div className="flex flex-wrap gap-3">
          {d.adjustment && <button type="button" className="btn btn-primary flex-1" onClick={() => void save("adjust")}>{t("fb.apply")}</button>}
          {d.outcome === "revert" && <button type="button" className="btn btn-primary flex-1" onClick={() => void save("revert")}>{t("cal.doRevert")}</button>}
          <button type="button" className="btn flex-1" onClick={() => void save("record")}>{t("cal.record")}</button>
        </div></div></Card>}
      <p className="text-sm text-mute">{t("cal.note")} <Link href="/teste" className="text-lav underline underline-offset-4">{t("nav.drag")}</Link></p>
    </div>
  );
}
