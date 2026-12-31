"use client";
import Link from "next/link";
import { Bot, ChevronRight, Gauge, History, LayoutDashboard, MoveUp, SlidersHorizontal, Users } from "lucide-react";
import { getWeapon } from "@/data/weapons";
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
  const sessions = last?.state.sessions.length ?? 0;
  return (
    <div className="space-y-8">
      <section className="relative grid items-center gap-4 md:grid-cols-[1.15fr_1fr]">
        <div className="relative z-10 animate-rise">
          <h1 className="text-[clamp(2.6rem,11vw,4.6rem)] font-bold leading-[0.98]">{t("home.title")}</h1>
          <p className="mt-4 max-w-[38ch] text-lg text-lav">{t("home.sub")}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
            <Link href="/gerar" className="btn btn-primary min-h-14! px-7! text-base!">{t("home.cta")}</Link>
            <Link href="/calibrar" className="btn min-h-14! px-6!">{t("home.cta2")}</Link>
          </div>
        </div>
        <div aria-hidden className="pointer-events-none absolute -right-4 -top-16 w-44 overflow-hidden md:static md:w-full md:overflow-visible"><Reticle className="w-80 max-w-none opacity-30 md:w-full md:opacity-100" /></div>
      </section>
      {Object.keys(draft.data).length > 0 && draft.step > 0 && draft.step < 6 && <Link href="/gerar" className="btn w-full justify-between!">{t("home.resume", { step: draft.step + 1 })}<ChevronRight aria-hidden /></Link>}
      {last && <Card title={t("home.last")} action={<span className="text-sm text-mute">{new Date(last.createdAt).toLocaleDateString(locale)}</span>}>
        <p className="mb-3 text-lav">{last.state.input.weapons.map((w) => getWeapon(w.id).name).join(" · ")}</p>
        <dl className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-6">{COMPONENTS.map((c) => <div key={c}><dt className="text-sm text-mute">{td(`comp.${c}`)}</dt><dd className="num text-2xl font-bold">{last.values[c]}</dd></div>)}</dl>
        <p className="mt-4 text-sm text-mute">{t("home.sessions", { n: sessions })}</p>
        <Link href={`/resultados?id=${last.id}`} className="btn mt-3">{t("home.continue")}<ChevronRight size={18} aria-hidden /></Link>
      </Card>}
      <nav aria-label={t("home.tools")}><ul className="grid gap-x-8 md:grid-cols-2">
        {LINKS.map(([h, k, d, Icon]) => <li key={h} className="border-b border-line"><Link href={h} prefetch={eager(h)} className="group flex min-h-20 items-center gap-4 py-3"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-card text-glow transition-transform group-hover:scale-110"><Icon aria-hidden /></span><span className="min-w-0 flex-1"><b className="font-display text-lg">{t(k)}</b><span className="block text-mute">{t(d)}</span></span><ChevronRight className="text-mute transition-transform group-hover:translate-x-1" aria-hidden /></Link></li>)}
      </ul></nav>
    </div>
  );
}
