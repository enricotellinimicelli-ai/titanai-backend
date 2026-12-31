"use client";
import { useEffect, useRef, useState } from "react";
import { CreditCard, Minus, Plus, ScanSearch } from "lucide-react";
import { CARD, detectDevice, inchesFromCard, type Detected } from "@/lib/device/detect";
import { useT } from "@/lib/i18n";
import type { SensiDraft } from "@/lib/validation/schemas";
import { Card, Notice } from "./ui";

type Fields = NonNullable<SensiDraft["device"]>;

function CardRuler({ onDone }: { onDone: (inches: number) => void }) {
  const { t } = useT();
  // Starting guess: Android's nominal 160 px per inch.
  const [px, setPx] = useState(() => Math.round((CARD.short / 25.4) * 160));
  const max = Math.min(screen.width, screen.height);
  const step = (d: number) => setPx((v) => Math.min(max, Math.max(150, v + d)));
  const inches = inchesFromCard(px, screen.width, screen.height);
  return (
    <div className="space-y-4">
      <p className="text-lav">{t("dd.cardHow")}</p>
      <div className="-mx-4 flex justify-center overflow-hidden"><div data-testid="card" className="relative rounded-xl border-2 border-dashed border-glow bg-deep/20" style={{ width: px, height: (px * CARD.long) / CARD.short }}><CreditCard aria-hidden className="absolute left-1/2 top-1/2 -translate-1/2 text-glow" size={36} /></div></div>
      <div className="flex items-center gap-2">
        <button type="button" className="btn w-12 px-0!" aria-label={t("dd.smaller")} onClick={() => step(-1)}><Minus size={18} /></button>
        <input type="range" aria-label={t("dd.cardSize")} min={150} max={max} value={px} onChange={(e) => setPx(Number(e.target.value))} style={{ "--fill": `${((px - 150) / (max - 150)) * 100}%` } as React.CSSProperties} />
        <button type="button" className="btn w-12 px-0!" aria-label={t("dd.bigger")} onClick={() => step(1)}><Plus size={18} /></button>
      </div>
      <button type="button" className="btn btn-primary w-full" onClick={() => onDone(inches)}>{t("dd.cardUse", { n: inches })}</button>
    </div>
  );
}

/** Reads the phone and fills only what is still empty; "again" replaces what was detected. */
export function DeviceDetect({ platform, device, onFill }: { platform?: string; device: Partial<Fields>; onFill: (p: Partial<Fields>) => void }) {
  const { t } = useT();
  const [found, setFound] = useState<Detected | null>(null), [busy, setBusy] = useState(true), [ruler, setRuler] = useState(false);
  const latest = useRef({ device, onFill });
  useEffect(() => { latest.current = { device, onFill }; });
  const fill = (d: Detected, replace: boolean) => {
    const values = { brand: d.brand, model: d.model, ramGb: d.ramGb, screenInches: d.screenInches, resolution: d.resolution, refreshHz: d.refreshHz, smallestWidth: d.smallestWidth };
    const now = latest.current.device as Record<string, unknown>;
    // A different phone chosen by hand must not receive this phone's screen.
    if (!replace && now.model && d.model !== now.model) return;
    latest.current.onFill(Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== null && v !== "" && (replace || !now[k]))) as Partial<Fields>);
  };
  useEffect(() => {
    let on = true;
    void detectDevice().catch(() => null).then((d) => { if (!on) return; setBusy(false); if (d && d.platform === platform) { setFound(d); fill(d, false); } });
    return () => { on = false; };
  }, [platform]);
  if (busy) return <p role="status" className="flex items-center gap-2 text-mute"><ScanSearch size={19} aria-hidden className="text-glow" />{t("dd.busy")}</p>;
  if (!found) return null;
  const inches = device.screenInches ?? found.screenInches;
  const no = t("dd.hidden");
  const rows: [string, string][] = [
    [t("f.deviceShort"), [found.brand, found.model].filter(Boolean).join(" ") || no],
    [t("f.ram"), found.ramGb === null ? no : t(found.ramGb === 8 ? "dd.ramMore" : "dd.ramNear", { n: found.ramGb })],
    [t("f.screen"), inches ? `${inches}″` : no],
    [t("f.resolution"), found.resolution],
    [t("f.refreshHz"), found.refreshHz ? `${found.refreshHz} Hz${found.hzMeasured ? ` (${t("dd.measured")})` : ""}` : no],
    [t("dd.density"), `${found.smallestWidth} dp`],
    [t("dd.system"), found.system ?? no],
    [t("dd.cores"), found.cores ? String(found.cores) : no],
  ];
  return (
    <Card title={t("dd.title")} className="border-glow/60!"><div className="space-y-4">
      <dl className="divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4 py-2"><dt className="text-mute">{k}</dt><dd className={v === no ? "text-right text-mute" : "text-right font-semibold"}>{v}</dd></div>)}</dl>
      {found.platform === "iphone" && <Notice>{t("dd.iphone")}</Notice>}
      {ruler ? <CardRuler onDone={(screenInches) => { onFill({ screenInches }); setRuler(false); }} />
        : !found.screenInches && <button type="button" className="btn w-full" onClick={() => setRuler(true)}><CreditCard size={19} aria-hidden />{t("dd.card")}</button>}
      <button type="button" className="btn w-full" onClick={() => fill(found, true)}>{t("dd.use")}</button>
      <p className="text-sm text-mute">{t("dd.note")}</p>
    </div></Card>
  );
}
