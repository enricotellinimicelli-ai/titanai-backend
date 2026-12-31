"use client";
import { useState } from "react";
import { WEAPONS, getWeapon } from "@/data/weapons";
import { createState } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { saveVersion } from "@/lib/storage/configs";
import { COMPONENTS, OPTIONS, type SavedConfig, type Values } from "@/lib/validation/schemas";
import { Card, Choice, Multi, Notice, SliderField, cx } from "./ui";

type Platform = (typeof OPTIONS.platform)[number];
const guess = (): Platform => (/iphone|ipod/i.test(navigator.userAgent) ? "iphone" : /android/i.test(navigator.userAgent) ? "android" : "emulator");

/** Straight from "I already have a sensitivity" to calibrating it. Uses no generation. */
export function QuickStart({ onReady }: { onReady?: (c: SavedConfig) => void }) {
  const { t, td, locale } = useT();
  const [platform, setPlatform] = useState<Platform>(guess), [weapons, setWeapons] = useState<string[]>([]), [all, setAll] = useState(false), [failed, setFailed] = useState(false);
  const [values, setValues] = useState<Partial<Values>>({});
  const missing = COMPONENTS.filter((c) => values[c] === undefined);
  const shown = WEAPONS.filter((w) => all || w.featured || weapons.includes(w.id)).map((w) => w.id);
  async function start() {
    try {
      const state = createState({ platform, current: values as Values, weapons: weapons.map((id) => ({ id })), priority: weapons[0]! });
      const c = await saveVersion(state, `${getWeapon(weapons[0]!).name} · ${new Date().toLocaleDateString(locale)}`);
      onReady?.(c);
    } catch { setFailed(true); }
  }
  return (
    <div className="space-y-6">
      <Card title={t("qs.values")}><p className="mb-4 text-mute">{t("qs.values.sub")}</p><div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
        {COMPONENTS.map((c) => <div key={c} className={cx(values[c] === undefined && "opacity-70")}><SliderField empty={values[c] === undefined} label={td(`comp.${c}`)} value={values[c] ?? 0} onChange={(v) => setValues({ ...values, [c]: v })} /></div>)}
      </div></Card>
      <div className="space-y-2"><Multi label={t("qs.weapons")} options={shown} value={weapons} name={(id) => getWeapon(id).name} onChange={(w) => { if (w.length <= 5) setWeapons(w); }} />
        {!all && <button type="button" className="min-h-11 text-glow underline underline-offset-4" onClick={() => setAll(true)}>{t("qs.allWeapons")}</button>}</div>
      <Choice label={t("f.platform")} options={OPTIONS.platform} value={platform} name={(p) => td(`opt.platform.${p}`)} onChange={setPlatform} />
      {failed && <Notice tone="error">{t("gen.error.failed")}</Notice>}
      <button type="button" className="btn btn-primary min-h-14! w-full" disabled={Boolean(missing.length) || !weapons.length} onClick={() => void start()}>{t("qs.start")}</button>
      <p className="text-sm text-mute">{missing.length ? t("qs.missing", { list: missing.map((c) => td(`comp.${c}`)).join(", ") }) : !weapons.length ? t("qs.noWeapon") : t("qs.free")}</p>
    </div>
  );
}
