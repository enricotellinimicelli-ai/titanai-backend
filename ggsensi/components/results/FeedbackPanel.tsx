"use client";
import Link from "next/link";
import { useState } from "react";
import { getWeapon } from "@/data/weapons";
import { AiError, askGrok, providerName, useAi } from "@/lib/ai/useAi";
import { parseFeedback } from "@/lib/engine/feedbackAnalyzer";
import { proposeFromIssues, type Proposal } from "@/lib/engine/recommendationEngine";
import { applyAdjustments } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { saveVersion } from "@/lib/storage/configs";
import { useCell } from "@/lib/storage/local";
import { patchSettings, settings } from "@/lib/storage/settings";
import { PROBLEMS, type Issue, type Problem, type SavedConfig } from "@/lib/validation/schemas";
import { Card, Choice, Multi, Notice, TextField } from "@/components/ui";
import { ProposalView } from "./ProposalView";

export function Consent({ provider }: { provider?: "xai" | "groq" }) {
  const { t } = useT();
  const { aiConsent } = useCell(settings);
  if (!provider) return <p className="text-sm text-mute">{t("ai.err.not_configured")}</p>;
  return <label className="flex min-h-11 items-start gap-3 text-sm text-mute"><input type="checkbox" className="mt-0.5 size-5 accent-violet" checked={aiConsent === provider} onChange={(e) => patchSettings({ aiConsent: e.target.checked ? provider : "" })} /><span>{t("ai.consent", { who: providerName(provider) })} <Link href="/privacidade" className="text-lav underline underline-offset-4">{t("nav.privacy")}</Link></span></label>;
}

export function FeedbackPanel({ config, onApplied, onClose }: { config: SavedConfig; onApplied: (c: SavedConfig) => void; /** Absent on the calibration page, where only the text field is shown. */ onClose?: () => void }) {
  const { t, td, locale } = useT();
  const ai = useAi();
  const { aiConsent } = useCell(settings);
  const [picked, setPicked] = useState<Problem[]>([]), [weapon, setWeapon] = useState("any"), [text, setText] = useState("");
  const [busy, setBusy] = useState(false), [res, setRes] = useState<{ issues: Issue[]; proposal: Proposal; source: "grok" | "local"; error?: string } | null>(null);
  const weapons = config.state.input.weapons.map((w) => w.id);

  async function analyze() {
    setBusy(true);
    const chips: Issue[] = picked.map((problem) => ({ weapon: weapon === "any" ? null : weapon, component: null, problem }));
    let fromText: Issue[] = [], source: "grok" | "local" = "local", error: string | undefined;
    if (text.trim()) {
      fromText = parseFeedback(text);
      if (ai.ready && aiConsent === ai.provider && text.trim().length >= 3) {
        try { const r = await askGrok("recalibrate", { state: config.state, locale, text }); fromText = r.result.issues; source = "grok"; ai.setRemaining(r.remaining); }
        catch (e) { error = e instanceof AiError ? e.message : "unavailable"; }
      }
    }
    const issues = [...chips, ...fromText];
    setRes({ issues, proposal: proposeFromIssues(config.state, issues), source, error });
    setBusy(false);
  }
  async function apply() {
    if (!res) return;
    const note = [...picked.map((p) => td(`prob.${p}`)), text.trim()].filter(Boolean).join(" · ");
    onApplied(await saveVersion(applyAdjustments(config.state, res.proposal.adjustments), config.name, config, note));
  }
  const retest = res?.proposal.adjustments.find((a) => a.delta !== 0 && a.weapon)?.weapon;
  return (
    <Card title={t(onClose ? "fb.title" : "cal.help")} className="animate-rise border-glow/60!"><div className="space-y-5">
      {onClose && <Multi label={t("fb.what")} options={PROBLEMS} value={picked} onChange={(v) => { setPicked(v); setRes(null); }} name={(p) => td(`prob.${p}`)} />}
      {picked.length > 0 && <Choice label={t("fb.which")} options={["any", ...weapons]} value={weapon} onChange={(v) => { setWeapon(v); setRes(null); }} name={(w) => (w === "any" ? t("fb.any") : getWeapon(w).name)} />}
      <TextField area label={t(onClose ? "fb.describe" : "cal.help.label")} placeholder={t(onClose ? "fb.example" : "cal.help.example")} max={500} value={text} onChange={(v) => { setText(v); setRes(null); }} />
      {(onClose || text.trim()) && (ai.status === "ready" ? <Consent provider={ai.provider} /> : ai.status !== "loading" && <p className="text-sm text-mute">{t("ai.localActive")}</p>)}
      {!res && <button type="button" className="btn btn-primary w-full" disabled={busy || (!picked.length && !text.trim())} onClick={() => void analyze()}>{t(busy ? "ai.thinking" : onClose ? "fb.analyze" : "cal.help.ask")}</button>}
      {res && <div className="space-y-4" aria-live="polite">
        {res.error && <Notice tone="warn">{td(`ai.err.${res.error}`)}</Notice>}
        <p className="text-sm text-mute">{t(res.source === "grok" ? "ai.readByGrok" : "ai.readByRules")}</p>
        {res.issues.length > 0 && <div><p className="font-semibold">{t("fb.understood")}</p><ul className="list-disc space-y-1 pl-5 text-lav">{res.issues.map((i) => <li key={`${i.weapon}|${i.component}|${i.problem}`}>{[i.weapon && getWeapon(i.weapon).name, i.component && td(`comp.${i.component}`), i.problem === "good" ? t("fb.isGood") : td(`prob.${i.problem}`)].filter(Boolean).join(" · ")}</li>)}</ul></div>}
        <ProposalView proposal={res.proposal} />
        {res.proposal.changes.length > 0 && <p>{retest ? t("fb.next", { weapon: getWeapon(retest).name }) : t("fb.nextAny")}</p>}
        <div className="flex flex-wrap gap-3">
          {res.proposal.adjustments.length > 0 && <button type="button" className="btn btn-primary flex-1" onClick={() => void apply()}>{t(res.proposal.changes.length ? "fb.apply" : "fb.saveNote")}</button>}
          {onClose && <><Link href={`/calibrar?id=${config.id}`} className="btn">{t("fb.test")}</Link>
          <button type="button" className="btn" onClick={onClose}>{t("fb.keep")}</button></>}
        </div>
      </div>}
    </div></Card>
  );
}
