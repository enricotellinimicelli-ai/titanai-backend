"use client";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useT, type Key } from "@/lib/i18n";
import { Gege, type GegeAct } from "./Gege";

// The chat and the engine behind it are fetched on the first tap, never with the page.
const Assistant = dynamic(() => import("./Assistant").then((m) => m.Assistant), { ssr: false });
const LINES: Key[] = ["gege.1", "gege.2", "gege.3", "gege.4", "gege.5"];
const ACTS: GegeAct[] = ["wave", "aura", "hop"];
/** The chat page already is Gegê; on the other two, a floating button would sit over the area being touched. */
const AWAY = ["/assistente", "/teste", "/hud"];
const SPEAK = 9_000, REST = 26_000;

export function GegeHelper() {
  const { t } = useT();
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null), root = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState(-1), [muted, setMuted] = useState(false), [act, setAct] = useState<GegeAct>("idle"), [open, setOpen] = useState(false), [loaded, setLoaded] = useState(false);
  const away = AWAY.includes(path), talking = line >= 0 && !muted && !open;

  // One cycle: say a line while moving, then stand quietly for longer than it spoke.
  useEffect(() => {
    if (away || open) return;
    let n = 0, timer = 0;
    const speak = () => { setLine(n % LINES.length); setAct(ACTS[n % ACTS.length]!); n++; timer = window.setTimeout(rest, SPEAK); };
    const rest = () => { setLine(-1); setAct("idle"); timer = window.setTimeout(speak, REST); };
    timer = window.setTimeout(speak, 1500);
    return () => clearTimeout(timer);
  }, [away, open]);
  // His eyes follow the finger or the mouse.
  useEffect(() => {
    if (away) return;
    let raf = 0;
    const look = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = root.current, b = el?.getBoundingClientRect();
        if (!el || !b) return;
        const dx = e.clientX - b.right + 38, dy = e.clientY - b.bottom + 60, d = Math.hypot(dx, dy) || 1;
        el.style.setProperty("--look-x", `${Math.round((dx / d) * 24)}px`); el.style.setProperty("--look-y", `${Math.round((dy / d) * 16)}px`);
      });
    };
    addEventListener("pointermove", look, { passive: true }); addEventListener("pointerdown", look, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("pointermove", look); removeEventListener("pointerdown", look); };
  }, [away]);

  if (away) return null;
  const show = () => { setLoaded(true); setOpen(true); dialog.current?.showModal(); };
  const close = () => dialog.current?.close();
  return <>
    <div ref={root} className="pointer-events-none fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.6rem)] right-2.5 z-30 flex items-end gap-1 lg:bottom-5 lg:right-6">
      {talking && <div key={line} className="pointer-events-auto mb-9 flex max-w-[min(15rem,62vw)] animate-pop items-center rounded-2xl rounded-br-sm bg-white text-[#1a0d30] shadow-[0_8px_30px_rgba(0,0,0,.5)]">
        <button type="button" onClick={show} className="min-h-11 py-2 pl-4 text-left text-[0.94rem] font-semibold leading-snug">{t(LINES[line]!)}</button>
        <button type="button" onClick={() => setMuted(true)} aria-label={t("gege.hush")} className="grid size-11 shrink-0 place-items-center text-[#5b4a78]"><X size={17} /></button>
      </div>}
      <button type="button" onClick={show} aria-haspopup="dialog" aria-label={t("gege.open")} className="pointer-events-auto rounded-2xl transition-transform active:scale-90"><Gege act={act} className="w-[4.4rem] lg:w-24" /></button>
    </div>
    <dialog ref={dialog} aria-label={t("gege.title")} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="gege-panel">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-line px-4 py-2"><Gege act={open ? "wave" : "idle"} className="w-12" /><p className="min-w-0 flex-1 leading-tight"><b className="font-display text-lg">Gegê</b><span className="block text-sm text-mute">{t("gege.role")}</span></p><button type="button" onClick={close} aria-label={t("gege.close")} className="grid size-11 place-items-center rounded-xl text-mute hover:bg-card"><X size={23} /></button></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4">{loaded && <Assistant compact />}</div>
      </div>
    </dialog>
  </>;
}
