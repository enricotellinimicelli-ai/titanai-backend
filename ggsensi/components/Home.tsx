"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bot, ChevronRight, Gauge, History, LayoutDashboard, MoveUp, SlidersHorizontal, Users } from "lucide-react";
import { getWeapon } from "@/data/weapons";
import { getQuota, type Quota } from "@/lib/generation";
import { useT, type Key } from "@/lib/i18n";
import { useConfigs } from "@/lib/storage/configs";
import { useCell } from "@/lib/storage/local";
import { activeConfig, draftCell } from "@/lib/storage/settings";
import { COMPONENTS } from "@/lib/validation/schemas";
import { Reticle } from "./art";
import { eager } from "./Shell";
import { Card } from "./ui";

const LINKS: [string, Key, Key, typeof Bot][] = [
  ["/calibrar", "nav.calibrate", "home.calibrate", SlidersHorizontal], ["/assistente", "nav.assistant", "home.assistant", Bot], ["/teste", "nav.drag", "home.drag", MoveUp],
  ["/hud", "nav.hud", "home.hud", LayoutDashboard], ["/performance", "nav.performance", "home.performance", Gauge], ["/historico", "nav.history", "home.history", History], ["/comunidade", "nav.community", "home.community", Users],
];
export function Home() {
  const { t, td, locale } = useT();
  const configs = useConfigs(), active = useCell(activeConfig), draft = useCell(draftCell);
  const last = configs?.find((c) => c.id === active) ?? configs?.[0];
  const [quota, setQuota] = useState<Quota | null>(null);
  useEffect(() => { void getQuota().then(setQuota); }, []);
  const sessions = last?.state.sessions.length ?? 0;
  return (
    <div className="space-y-8">
      <section className="relative grid items-center gap-4 md:grid-cols-[1.15fr_1fr]">
        <div className="relative z-10">
          <h1 className="text-[clamp(2.6rem,11vw,4.6rem)] font-bold leading-[0.98]">{t("home.title")}</h1>
          <p className="mt-4 max-w-[38ch] text-lg text-lav">{t("home.sub")}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
            <Link href="/gerar" className="btn btn-primary min-h-14! px-7! text-base!">{t("home.cta")}</Link>
            <Link href="/calibrar" className="btn min-h-14! px-6!">{t("home.cta2")}</Link>
          </div>
          <p className="mt-3 min-h-6 text-sm text-mute">{quota && t("quota.left", { n: quota.remaining })}</p>
        </div>
        <div aria-hidden className="pointer-events-none absolute -right-3 -top-6 w-52 opacity-35 md:static md:w-full md:opacity-100"><Reticle className="w-full" /></div>
      </section>
      {Object.keys(draft.data).length > 0 && draft.step > 0 && draft.step < 6 && <Link href="/gerar" className="btn w-full justify-between!">{t("home.resume", { step: draft.step + 1 })}<ChevronRight aria-hidden /></Link>}
      {last && <Card title={t("home.last")} action={<span className="text-sm text-mute">{new Date(last.createdAt).toLocaleDateString(locale)}</span>}>
        <p className="mb-3 text-lav">{last.state.input.weapons.map((w) => getWeapon(w.id).name).join(" · ")}</p>
        <dl className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-6">{COMPONENTS.map((c) => <div key={c}><dt className="text-sm text-mute">{td(`comp.${c}`)}</dt><dd><span className="num text-2xl font-bold">{last.values[c]}</span><span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-[#2a2340]"><span className="block h-full rounded-full bg-linear-to-r from-deep to-glow" style={{ width: `${last.values[c] / 2}%` }} /></span></dd></div>)}</dl>
        <p className="mt-4 text-sm text-mute">{t("home.sessions", { n: sessions })}</p>
        <Link href={`/resultados?id=${last.id}`} className="btn mt-3">{t("home.continue")}<ChevronRight size={18} aria-hidden /></Link>
      </Card>}
      <nav aria-label={t("home.tools")}><ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {LINKS.map(([h, k, d, Icon], i) => <li key={h} className={i === 0 ? "col-span-2 md:col-span-1" : i === LINKS.length - 1 ? "md:col-span-3" : undefined}><Link href={h} prefetch={eager(h)} className="tile group"><span className="tile-icon"><Icon size={23} aria-hidden /></span><b className="font-display text-lg leading-tight">{t(k)}</b><span className="text-sm leading-snug text-mute">{t(d)}</span></Link></li>)}
      </ul></nav>
    </div>
  );
}
