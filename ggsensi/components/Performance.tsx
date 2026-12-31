"use client";
import { useState } from "react";
import { PERF_PROFILES, analyzePerformance, type PerfProfile } from "@/lib/engine/performanceAnalyzer";
import { useT } from "@/lib/i18n";
import { useConfigs } from "@/lib/storage/configs";
import { useCell } from "@/lib/storage/local";
import { activeConfig } from "@/lib/storage/settings";
import { OPTIONS, deviceSchema } from "@/lib/validation/schemas";
import { Card, Choice, Multi, Notice, NumberField, PageTitle } from "./ui";

export function Performance() {
  const { t, td, msg } = useT();
  const configs = useConfigs(), active = useCell(activeConfig);
  const known = (configs?.find((c) => c.id === active) ?? configs?.[0])?.state.input.device ?? deviceSchema.parse({});
  const [o, setO] = useState<Partial<typeof known>>({}), [profile, setProfile] = useState<PerfProfile | null>(null);
  const device = { ...known, ...o }, r = analyzePerformance(device), p = profile ?? r.profile;
  return (
    <div className="space-y-6">
      <PageTitle title={t("nav.performance")} sub={t("perf.sub")} />
      <Multi label={t("f.stability")} options={OPTIONS.stability} value={device.stability} name={(v) => td(`opt.stability.${v}`)} onChange={(s) => setO({ ...o, stability: s.at(-1) === "stable" ? ["stable"] : s.filter((x) => x !== "stable") })} />
      <div className="grid gap-4 sm:grid-cols-3">
        <NumberField label={t("f.fps")} value={device.fps} onChange={(fps) => setO({ ...o, fps })} min={15} max={240} error={t("form.range", { min: 15, max: 240 })} />
        <NumberField label={t("f.refreshHz")} unit="Hz" value={device.refreshHz} onChange={(refreshHz) => setO({ ...o, refreshHz })} min={30} max={240} error={t("form.range", { min: 30, max: 240 })} />
        <NumberField label={t("f.ram")} unit="GB" value={device.ramGb} onChange={(ramGb) => setO({ ...o, ramGb })} min={1} max={32} error={t("form.range", { min: 1, max: 32 })} />
      </div>
      <Card title={t("perf.diagnosis")}><ul className="space-y-2.5 text-lav">{r.notes.map((n) => <li key={n.key}>{msg(n)}</li>)}</ul></Card>
      <Choice label={t("perf.profile")} hint={t("perf.suggested", { profile: td(`perf.p.${r.profile}`) })} options={PERF_PROFILES} value={p} name={(v) => td(`perf.p.${v}`)} onChange={setProfile} />
      <Card title={td(`perf.p.${p}`)}><ul className="list-disc space-y-2 pl-5 text-lav">{[1, 2, 3].map((i) => <li key={i}>{td(`perf.p.${p}.${i}`)}</li>)}</ul></Card>
      <Card title={t("perf.always")}><ul className="list-disc space-y-2 pl-5 text-lav">{[1, 2, 3, 4, 5].map((i) => <li key={i}>{td(`perf.a.${i}`)}</li>)}</ul></Card>
      <Notice>{t("perf.limit")}</Notice>
    </div>
  );
}
