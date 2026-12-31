"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Bot, ChartNoAxesColumn, CircleHelp, CircleUserRound, Crosshair, Gauge, History, House, LayoutDashboard, Menu, MoveUp, Settings2, Shield, Sigma, SlidersHorizontal, Users, WifiOff, X } from "lucide-react";
import { cloudConfigured } from "@/lib/auth/config";
import { LOCALES, useT, type Key } from "@/lib/i18n";
import { useCell, useOnline } from "@/lib/storage/local";
import { patchSettings, settings } from "@/lib/storage/settings";
import { GegeHelper } from "./assistant/GegeHelper";
import { Logo } from "./Logo";
import { cx } from "./ui";

/** Account and community pages load the Supabase client, so they are fetched only when opened. */
export const eager = (href: string) => (["/perfil", "/comunidade", "/ranking"].includes(href) ? false : null);

type Item = [string, Key, typeof House];
const MAIN: Item[] = [["/", "nav.home", House], ["/calibrar", "nav.calibrate", SlidersHorizontal], ["/gerar", "nav.generate", Crosshair], ["/historico", "nav.history", History], ["/perfil", "nav.profile", CircleUserRound]];
export const MORE: Item[] = [["/assistente", "nav.assistant", Bot], ["/teste", "nav.drag", MoveUp], ["/hud", "nav.hud", LayoutDashboard], ["/performance", "nav.performance", Gauge], ["/comunidade", "nav.community", Users], ["/ranking", "nav.ranking", ChartNoAxesColumn], ["/configuracoes", "nav.settings", Settings2], ["/ajuda", "nav.help", CircleHelp], ["/metodologia", "nav.method", Sigma], ["/privacidade", "nav.privacy", Shield]];

/** Grouped links shared by the desktop sidebar and the mobile drawer. */
function MenuLinks({ active, onNavigate }: { active: (h: string) => boolean; onNavigate?: () => void }) {
  const { t } = useT();
  const tools = MORE.slice(0, 6), rest = MORE.slice(6);
  const group = (items: Item[]) => <ul className="space-y-0.5">{items.map(([h, k, Icon]) => <li key={h}>
    <Link href={h} prefetch={eager(h)} onClick={onNavigate} aria-current={active(h) ? "page" : undefined} className={cx("flex min-h-12 items-center gap-3.5 rounded-xl border px-3.5", active(h) ? "border-glow/40 bg-linear-to-r from-deep/50 to-deep/15 font-semibold text-glow shadow-[inset_4px_0_0_var(--color-electric)]" : "border-transparent text-mute hover:bg-card hover:text-ink")}>
      <Icon size={21} aria-hidden /><span className="flex-1">{t(k)}</span>{h === "/assistente" && <span aria-hidden className="num rounded-md bg-deep/40 px-2 py-0.5 text-xs font-bold text-glow">{t("nav.aiBadge")}</span>}</Link></li>)}</ul>;
  return (
    <nav aria-label={t("nav.menu")} className="flex flex-1 flex-col gap-5">
      <div><p className="mb-1.5 px-3.5 text-sm font-semibold text-mute">{t("nav.main.group")}</p>{group(MAIN)}</div>
      <div><p className="mb-1.5 px-3.5 text-sm font-semibold text-mute">{t("nav.tools")}</p>{group(tools)}</div>
      <div className="mt-auto border-t border-line pt-3">{group(rest)}</div>
    </nav>
  );
}
function Drawer({ active }: { active: (h: string) => boolean }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  // A native modal dialog keeps focus inside, closes on Esc and on Android's back gesture where supported.
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={t("nav.open")} onClick={() => ref.current?.showModal()} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-xl text-lav hover:bg-card lg:hidden"><Menu size={25} /></button>
    <dialog ref={ref} aria-label={t("nav.menu")} onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="drawer">
      <div className="flex min-h-full flex-col px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mb-5 flex items-center justify-between pl-2.5"><Logo /><button type="button" aria-label={t("nav.close")} onClick={close} className="grid size-11 place-items-center rounded-xl text-mute hover:bg-card"><X size={23} /></button></div>
        <MenuLinks active={active} onNavigate={close} />
      </div>
    </dialog>
  </>;
}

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
  const initial = [...useCell(settings).nick.trim()][0]?.toUpperCase();
  useEffect(() => { if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js"); }, []);
  // Once a day per visitor is what gets counted; the server ignores the rest.
  useEffect(() => { if (cloudConfigured) void fetch("/api/visit", { method: "POST" }).catch(() => undefined); }, []);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h) || (h === "/gerar" && path === "/resultados"));
  return (
    <>
      <Backdrop />
      <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed! focus:left-4 focus:top-4 focus:z-50">{t("nav.skip")}</a>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-y-auto border-r border-line bg-bg2/70 p-4 lg:flex">
        <Link href="/" className="mb-6 px-2 py-2"><Logo /></Link>
        <MenuLinks active={active} />
      </aside>
      <div className="lg:pl-60">
        <header className="flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] lg:justify-end lg:px-8">
          <div className="flex min-w-0 items-center gap-2 lg:hidden"><Drawer active={active} /><Link href="/" className="py-2" aria-label="GGSENSI"><Logo /></Link></div>
          <div className="flex items-center gap-1">
            <select aria-label={t("set.language")} value={locale} onChange={(e) => patchSettings({ locale: e.target.value as typeof locale })} className="min-h-11 rounded-xl bg-transparent px-2 text-sm font-semibold text-lav [&>option]:bg-bg2">
              {LOCALES.map((l) => <option key={l} value={l}>{l.slice(0, 2).toUpperCase()}</option>)}
            </select>
            <Link href="/configuracoes" aria-label={t("nav.settings")} className="hidden size-11 place-items-center rounded-xl text-lav hover:bg-card min-[372px]:grid"><Settings2 size={21} /></Link>
            <Link href="/perfil" prefetch={false} aria-label={t("nav.profile")} className="grid size-11 place-items-center rounded-xl text-lav hover:bg-card">{initial ? <span className="grid size-8 place-items-center rounded-full bg-linear-to-br from-deep to-electric text-sm font-bold text-white">{initial}</span> : <CircleUserRound size={23} />}</Link>
          </div>
        </header>
        {!online && <p role="status" className="mx-4 mt-2 flex items-center gap-2 rounded-xl bg-warn/15 px-4 py-2.5 text-sm text-warn lg:mx-8"><WifiOff size={17} aria-hidden />{t("app.offline")}</p>}
        <main id="main" className="mx-auto max-w-5xl px-4 pb-[calc(11.5rem+env(safe-area-inset-bottom))] pt-5 lg:px-8 lg:pb-36">{children}</main>
      </div>
      <nav aria-label={t("nav.main")} className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-end justify-between rounded-2xl border border-line bg-bg2 px-1.5 py-1.5 lg:hidden">
        {MAIN.map(([h, k, Icon]) => h === "/gerar" ? (
          <Link key={h} href={h} prefetch={eager(h)} aria-current={active(h) ? "page" : undefined} className="flex flex-1 flex-col items-center gap-1 pb-1 text-xs font-semibold text-white">
            <span className="-mt-8 grid size-16 place-items-center rounded-2xl border border-white/20 bg-linear-to-br from-[#5b21b6] via-deep to-glow shadow-[0_8px_30px_rgba(168,85,247,.65)] ring-4 ring-bg2"><Icon size={27} aria-hidden /></span>{t(k)}
          </Link>
        ) : (
          <Link key={h} href={h} prefetch={eager(h)} aria-current={active(h) ? "page" : undefined} className={cx("flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs", active(h) ? "font-semibold text-glow" : "text-mute")}><Icon size={21} aria-hidden />{t(k)}</Link>
        ))}
      </nav>
      <GegeHelper />
    </>
  );
}
