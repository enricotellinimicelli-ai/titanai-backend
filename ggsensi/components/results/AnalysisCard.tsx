"use client";
import { useState } from "react";
import { getWeapon } from "@/data/weapons";
import { AiError, askGrok, useAi } from "@/lib/ai/useAi";
import type { AnalysisOutput } from "@/lib/ai/grokValidator";
import { useT } from "@/lib/i18n";
import { useCell } from "@/lib/storage/local";
import { settings } from "@/lib/storage/settings";
import type { SavedConfig } from "@/lib/validation/schemas";
import { Card, Notice } from "@/components/ui";
import { Consent } from "./FeedbackPanel";

export function AnalysisCard({ config }: { config: SavedConfig }) {
  const { t, td, locale } = useT();
  const ai = useAi();
  const { aiConsent } = useCell(settings);
  const [out, setOut] = useState<AnalysisOutput | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true); setError(null);
    try { const r = await askGrok("analyze", { state: config.state, locale }); setOut(r.result); ai.setRemaining(r.remaining); }
    catch (e) { setError(e instanceof AiError ? e.message : "unavailable"); }
    setBusy(false);
  }
  return (
    <Card title={t("an.title")}>
      {out ? <div className="animate-rise space-y-4">
        <p>{out.summary}</p>
        <dl className="space-y-3">{out.weapons.map((w) => <div key={w.weapon}><dt className="font-display font-semibold text-glow">{getWeapon(w.weapon).name}</dt><dd>{w.observation}</dd></div>)}
          {(["history", "dpi", "hud", "nextTest"] as const).filter((k) => out[k]).map((k) => <div key={k}><dt className="font-semibold">{td(`an.${k}`)}</dt><dd className="text-lav">{out[k]}</dd></div>)}</dl>
        {out.training.length > 0 && <ul className="list-disc space-y-1 pl-5">{out.training.map((x) => <li key={x}>{x}</li>)}</ul>}
        <p className="text-sm text-mute">{t("an.byGrok")}</p>
      </div> : ai.status === "ready" ? <div className="space-y-3">
        <p className="text-mute">{t("an.sub")}</p><Consent provider={ai.provider} />
        {error && <Notice tone="warn">{td(`ai.err.${error}`)}</Notice>}
        <button type="button" className="btn" disabled={busy || aiConsent !== ai.provider || !ai.ready} onClick={() => void run()}>{t(busy ? "ai.thinking" : "an.run")}</button>
        <p className="text-sm text-mute">{t("ai.left", { n: ai.remaining })}</p>
      </div> : <p className="text-mute">{t(ai.status === "loading" ? "app.loading" : "an.off")}</p>}
    </Card>
  );
}
