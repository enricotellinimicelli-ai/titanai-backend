"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { providerName, useAi } from "@/lib/ai/useAi";
import { LOCALES, useT } from "@/lib/i18n";
import { clearConfigs } from "@/lib/storage/configs";
import { clearLocal, useCell, useMounted } from "@/lib/storage/local";
import { patchSettings, settings } from "@/lib/storage/settings";
import { Card, Choice, Notice, PageTitle } from "./ui";

interface InstallEvent extends Event { prompt(): Promise<unknown> }
const NAMES: Record<string, string> = { "pt-BR": "Português (BR)", en: "English", es: "Español" };
export function SettingsView() {
  const { t, td } = useT();
  const ai = useAi();
  const s = useCell(settings), mounted = useMounted();
  const [confirm, setConfirm] = useState(false), [cleared, setCleared] = useState(false), [install, setInstall] = useState<InstallEvent | null>(null);
  useEffect(() => { const f = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); }; addEventListener("beforeinstallprompt", f); return () => removeEventListener("beforeinstallprompt", f); }, []);
  if (!mounted) return <PageTitle title={t("nav.settings")} />;
  return (
    <div className="space-y-6"><PageTitle title={t("nav.settings")} />
      <Choice label={t("set.language")} options={["auto", ...LOCALES] as const} value={s.locale} name={(l) => NAMES[l] ?? t("set.auto")} onChange={(locale) => patchSettings({ locale })} />
      <Choice label={t("set.effects")} hint={t("set.effects.hint")} options={["auto", "eco", "off"] as const} value={s.effects} name={(e) => td(`set.effects.${e}`)} onChange={(effects) => patchSettings({ effects })} />
      <Card title={t("nav.assistant")}>{ai.provider ? <div className="space-y-3">
        <Choice label={t("set.ai")} options={["on", "off"] as const} value={s.aiConsent === ai.provider ? "on" : "off"} name={(v) => t(v === "on" ? "set.ai.on" : "set.ai.off")} onChange={(v) => patchSettings({ aiConsent: v === "on" ? ai.provider! : "" })} />
        <p className="text-sm text-mute">{t("set.ai.hint", { who: providerName(ai.provider) })} <Link href="/privacidade" className="text-lav underline underline-offset-4">{t("nav.privacy")}</Link></p>
      </div> : <p className="text-mute">{t(ai.status === "loading" ? "app.loading" : ai.status === "disabled" ? "ai.err.disabled" : ai.status === "unavailable" ? "ai.err.unavailable" : "ai.err.not_configured")}</p>}</Card>
      <Card title={t("set.install")}><p className="mb-3 text-mute">{t(install ? "set.install.can" : "set.install.how")}</p>{install && <button type="button" className="btn" onClick={() => void install.prompt().then(() => setInstall(null))}>{t("set.install")}</button>}</Card>
      <Card title={t("set.data")}><p className="mb-3 text-mute">{t("set.data.sub")}</p><div className="flex flex-wrap gap-3">{confirm ? <><button type="button" className="btn text-err" onClick={async () => { await clearConfigs(); clearLocal(); setConfirm(false); setCleared(true); }}>{t("set.data.confirm")}</button><button type="button" className="btn" onClick={() => setConfirm(false)}>{t("form.cancel")}</button></> : <button type="button" className="btn" onClick={() => setConfirm(true)}>{t("set.data.delete")}</button>}</div>{cleared && <div className="mt-3"><Notice tone="ok">{t("set.data.done")}</Notice></div>}</Card>
    </div>
  );
}
