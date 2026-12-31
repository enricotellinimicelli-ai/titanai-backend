"use client";
import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import { measureDrag, summarizeDrags, type DragMetrics, type Point } from "@/lib/calibration/dragAnalysis";
import { useT } from "@/lib/i18n";
import { draftCell } from "@/lib/storage/settings";
import { Card, Choice, Notice, PageTitle } from "./ui";

const TARGET = { x: 0.5, y: 0.3 }, START_Y = 0.72;
/** All coordinates are fractions of the area's height, measured from its centre line. */
export function DragTest() {
  const { t, td } = useT();
  const area = useRef<HTMLDivElement>(null), path = useRef<Point[]>([]);
  const [total, setTotal] = useState<5 | 10 | 20>(10), [runs, setRuns] = useState<DragMetrics[]>([]), [live, setLive] = useState<Point[] | null>(null), [hint, setHint] = useState(false);
  const at = (e: PointerEvent): Point => { const r = area.current!.getBoundingClientRect(); return { x: 0.5 + (e.clientX - r.left - r.width / 2) / r.height, y: (e.clientY - r.top) / r.height, t: e.timeStamp }; };
  const finished = runs.length >= total;
  const line = (ps: Point[]) => ps.map((p) => `${(p.x - 0.5) * 100},${p.y * 100}`).join(" ");
  function down(e: PointerEvent) {
    if (finished || path.current.length) return;
    const p = at(e);
    if (p.y < 0.58) { setHint(true); return; }
    setHint(false); area.current!.setPointerCapture(e.pointerId); path.current = [p]; setLive([p]);
  }
  function move(e: PointerEvent) { if (path.current.length) { path.current.push(at(e)); setLive([...path.current]); } }
  function up(e: PointerEvent) {
    if (!path.current.length) return;
    path.current.push(at(e));
    const m = measureDrag(path.current, TARGET);
    path.current = []; setLive(null);
    if (m) setRuns((r) => [...r, m]); else setHint(true);
  }
  const s = finished ? summarizeDrags(runs) : null;
  const useIt = () => { const d = draftCell.get(); if (s) draftCell.set({ ...d, data: { ...d.data, player: { ...d.data.player, drag: s.length === "short" ? "short" : s.length === "long" ? "long" : "straight" } } }); };
  return (
    <>
      <PageTitle title={t("drag.title")} sub={t("drag.sub")} />
      <div className="space-y-5">
        <Choice label={t("drag.count")} options={[5, 10, 20] as const} value={total} name={(n) => td(`drag.n.${n}`)} onChange={(n) => { setTotal(n); setRuns([]); }} />
        <div ref={area} role="application" aria-label={t("drag.area")} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { path.current = []; setLive(null); }}
          className="card relative h-[min(62dvh,34rem)] touch-none select-none overflow-hidden p-0!">
          <svg viewBox="-50 0 100 100" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 size-full" fill="none" aria-hidden>
            <path d="M-50 58H50" stroke="#a855f7" strokeOpacity=".3" strokeDasharray="1.5 2" vectorEffect="non-scaling-stroke" />
            <path d="M0 25l4.4 2.5v5L0 35l-4.4-2.5v-5z" stroke="#c084fc" strokeWidth=".7" fill="#a855f7" fillOpacity=".25" /><circle cx="0" cy="30" r="1" fill="#fff" />
            <path d="M-9 60v-6l6-4h6l6 4v6" stroke="#8b5cf6" strokeOpacity=".5" strokeWidth=".7" />
            <circle cx="0" cy={START_Y * 100} r="6" stroke="#ddd6fe" strokeWidth=".6" /><path d={`M0 ${START_Y * 100 + 3}v-6m-2 2l2-2 2 2`} stroke="#ddd6fe" strokeWidth=".7" />
            {runs.map((r, i) => <polyline key={i} points={line(r.path)} stroke="#a855f7" strokeOpacity={finished ? 0.7 : 0.25} strokeWidth=".5" />)}
            {finished && runs.map((r, i) => <circle key={i} cx={(r.path.at(-1)!.x - 0.5) * 100} cy={r.path.at(-1)!.y * 100} r="1" fill="#22c55e" />)}
            {live && <><polyline points={line(live)} stroke="#fff" strokeWidth=".7" /><circle cx={(live.at(-1)!.x - 0.5) * 100} cy={live.at(-1)!.y * 100} r="2.4" stroke="#fff" strokeWidth=".6" /></>}
          </svg>
          <p className="num pointer-events-none absolute left-4 top-3 font-bold" role="status">{runs.length}/{total}</p>
          <p className="num pointer-events-none absolute right-4 top-3 text-mute">{runs.length ? `${Math.round(runs.at(-1)!.duration)} ms` : ""}</p>
          <p className="pointer-events-none absolute inset-x-4 bottom-3 text-center text-sm text-mute">{hint ? t("drag.hint") : finished ? t("drag.done") : t("drag.instruction")}</p>
        </div>
        {s && <Card title={t("drag.result")} className="animate-rise"><ul className="mb-4 flex flex-wrap gap-2">
          {[td(`drag.len.${s.length}`), t(s.consistent ? "drag.consistent" : "drag.irregular"), s.lateral && td(`drag.lat.${s.lateral}`), s.vertical && td(`drag.ver.${s.vertical}`)].filter(Boolean).map((x) => <li key={x as string} className="rounded-lg bg-deep/40 px-3 py-1.5 font-medium">{x}</li>)}</ul>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{([["drag.m.distance", `${Math.round(s.distance * 100)}%`], ["drag.m.speed", `${Math.round(s.speed * 100)}%/s`], ["drag.m.duration", `${Math.round(s.duration)} ms`], ["drag.m.spread", `${(s.spread * 100).toFixed(1)}%`]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-mute">{t(k)}</dt><dd className="num text-xl font-bold">{v}</dd></div>)}</dl>
          <Link href="/gerar" onClick={useIt} className="btn btn-primary mt-5">{t("drag.use")}</Link></Card>}
        <div className="flex flex-wrap gap-3">{runs.length > 0 && <button type="button" className="btn" onClick={() => setRuns([])}>{t("drag.again")}</button>}<Link href="/gerar" className="btn">{t("drag.skip")}</Link></div>
        <Notice>{t("drag.limit")}</Notice>
      </div>
    </>
  );
}
