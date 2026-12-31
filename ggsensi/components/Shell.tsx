"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Bot, ChartNoAxesColumn, CircleHelp, CircleUserRound, Crosshair, Gauge, History, House, LayoutDashboard, MoveUp, Settings2, Shield, Sigma, SlidersHorizontal, Users, WifiOff } from "lucide-react";
import { LOCALES, useT, type Key } from "@/lib/i18n";
import { useCell, useOnline } from "@/lib/storage/local";
import { patchSettings, settings } from "@/lib/storage/settings";
import { Logo } from "./Logo";
import { cx } from "./ui";

/** Account and community pages load the Supabase client, so they are fetched only when opened. */
export const eager = (href: string) => (["/perfil", "/comunidade", "/ranking"].includes(href) ? false : null);

type Item = [string, Key, typeof House];
const MAIN: Item[] = [["/", "nav.home", House], ["/calibrar", "nav.calibrate", SlidersHorizontal], ["/gerar", "nav.generate", Crosshair], ["/historico", "nav.history", History], ["/perfil", "nav.profile", CircleUserRound]];
export const MORE: Item[] = [["/assistente", "nav.assistant", Bot], ["/teste", "nav.drag", MoveUp], ["/hud", "nav.hud", LayoutDashboard], ["/performance", "nav.performance", Gauge], ["/comunidade", "nav.community", Users], ["/ranking", "nav.ranking", ChartNoAxesColumn], ["/configuracoes", "nav.settings", Settings2], ["/ajuda", "nav.help", CircleHelp], ["/metodologia", "nav.method", Sigma], ["/privacidade", "nav.privacy", Shield]];

function Particles({ count }: { count: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, g = cv?.getContext("2d");
    if (!cv || !g) return;
    let raf = 0, last = 0;
    const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
    size();
    // Low-discrepancy placement: even spread, no randomness needed.
    const ps = Array.from({ length: count }, (_, i) => ({ x: (i * 0.618034) % 1, y: (i * 0.754878) % 1, r: 0.7 + (i % 3) * 0.5, v: 0.006 + (i % 5) * 0.002 }));
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 33) return; // 30 fps is enough for slow dots
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      g.clearRect(0, 0, cv.width, cv.height);
      for (const p of ps) { p.y = (p.y - p.v * dt + 1) % 1; g.globalAlpha = 0.25 + p.r * 0.2; g.fillStyle = "#c084fc"; g.fillRect(p.x * cv.width, p.y * cv.height, p.r * 1.6, p.r * 1.6); }
    };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(draw); };
    vis();
    document.addEventListener("visibilitychange", vis); addEventListener("resize", size);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", vis); removeEventListener("resize", size); };
  }, [count]);
  return <canvas ref={ref} className="absolute inset-0" />;
}
function Backdrop() {
  const { effects } = useCell(settings);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { document.documentElement.dataset.effects = effects; }, [effects]);
  const weak = typeof navigator !== "undefined" && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const count = effects === "off" || still ? 0 : effects === "eco" || weak ? 12 : 36;
  return <div ref={ref} className="backdrop" aria-hidden suppressHydrationWarning><Particles count={count} /></div>;
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, locale } = useT();
  const path = usePathname();
  const online = useOnline();
  useEffect(() => { if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js"); }, []);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h) || (h === "/gerar" && path === "/resultados"));
  return (
    <>
      <Backdrop />
      <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed! focus:left-4 focus:top-4 focus:z-50">{t("nav.skip")}</a>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-y-auto border-r border-line bg-bg2/70 p-4 lg:flex">
        <Link href="/" className="mb-6 px-2 py-2"><Logo /></Link>
        <nav aria-label={t("nav.main")} className="space-y-0.5">
          {[...MAIN, ...MORE].map(([h, k, Icon], i) => (
            <Link key={h} href={h} prefetch={eager(h)} aria-current={active(h) ? "page" : undefined} className={cx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.94rem]", i === MAIN.length && "mt-4!", active(h) ? "bg-deep/35 font-semibold text-white" : "text-mute hover:bg-card hover:text-ink")}><Icon size={19} aria-hidden />{t(k)}</Link>
          ))}
        </nav>
      </aside>
      <div className="lg:pl-60">
        <header className="flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] lg:justify-end lg:px-8">
          <Link href="/" className="py-2 lg:hidden" aria-label="GGSENSI"><Logo /></Link>
          <div className="flex items-center gap-1">
            <select aria-label={t("set.language")} value={locale} onChange={(e) => patchSettings({ locale: e.target.value as typeof locale })} className="min-h-11 rounded-xl bg-transparent px-2 text-sm font-semibold text-lav [&>option]:bg-bg2">
              {LOCALES.map((l) => <option key={l} value={l}>{l.slice(0, 2).toUpperCase()}</option>)}
            </select>
            <Link href="/configuracoes" aria-label={t("nav.settings")} className="grid size-11 place-items-center rounded-xl text-lav hover:bg-card"><Settings2 size={21} /></Link>
            <Link href="/perfil" prefetch={false} aria-label={t("nav.profile")} className="grid size-11 place-items-center rounded-xl text-lav hover:bg-card"><CircleUserRound size={22} /></Link>
          </div>
        </header>
        {!online && <p role="status" className="mx-4 mt-2 flex items-center gap-2 rounded-xl bg-warn/15 px-4 py-2.5 text-sm text-warn lg:mx-8"><WifiOff size={17} aria-hidden />{t("app.offline")}</p>}
        <main id="main" className="mx-auto max-w-5xl px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-5 lg:px-8 lg:pb-16">{children}</main>
      </div>
      <nav aria-label={t("nav.main")} className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-end justify-between rounded-2xl border border-line bg-bg2 px-1.5 py-1.5 lg:hidden">
        {MAIN.map(([h, k, Icon]) => h === "/gerar" ? (
          <Link key={h} href={h} prefetch={eager(h)} aria-current={active(h) ? "page" : undefined} className="flex flex-1 flex-col items-center gap-1 pb-1 text-xs font-semibold text-white">
            <span className="-mt-7 grid size-14 place-items-center rounded-2xl bg-linear-to-br from-deep to-electric shadow-[0_6px_24px_rgba(168,85,247,.5)]"><Icon size={27} aria-hidden /></span>{t(k)}
          </Link>
        ) : (
          <Link key={h} href={h} prefetch={eager(h)} aria-current={active(h) ? "page" : undefined} className={cx("flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs", active(h) ? "font-semibold text-glow" : "text-mute")}><Icon size={21} aria-hidden />{t(k)}</Link>
        ))}
      </nav>
    </>
  );
}
