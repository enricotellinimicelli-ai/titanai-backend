"use client";
import { useRef, useState, type PointerEvent } from "react";
import { Download, RotateCcw } from "lucide-react";
import { recommendHud } from "@/lib/engine/hudRecommendation";
import { useT } from "@/lib/i18n";
import { download } from "@/lib/sharing/image";
import { useConfigs } from "@/lib/storage/configs";
import { useCell, useMounted } from "@/lib/storage/local";
import { activeConfig, hudCell } from "@/lib/storage/settings";
import { OPTIONS, hudElementSchema, inputSchema, type HudElement } from "@/lib/validation/schemas";
import { Card, Choice, Notice, PageTitle, cx } from "./ui";

const ART: Record<HudElement["id"], string> = {
  fire: "M12 3v5M12 16v5M3 12h5M16 12h5M12 11v2", stick: "M12 5v14M5 12h14M9 8l3-3 3 3M9 16l3 3 3-3", jump: "M12 19V6M6 11l6-6 6 6", crouch: "M7 6l5 5 5-5M7 13l5 5 5-5", prone: "M3 15h18M6 11h6",
  scope: "M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14M12 9v6M9 12h6", gloo: "M5 19V9l7-4 7 4v10zM5 13h14M12 5v14", swap: "M5 9h13l-3-3M19 15H6l3 3", reload: "M18 9a7 7 0 1 0 1 5M19 4v5h-5",
};
export function HudEditor() {
  const { t, td, msg } = useT();
  const mounted = useMounted(), configs = useConfigs(), active = useCell(activeConfig), stored = useCell(hudCell);
  const base = configs?.find((c) => c.id === active)?.state.input ?? configs?.[0]?.state.input ?? inputSchema.parse({ platform: "android", weapons: [{ id: "ump" }], priority: "ump" });
  const [o, setO] = useState<Partial<typeof base.player>>({}), [sel, setSel] = useState<HudElement["id"]>("fire"), [grid, setGrid] = useState(true), [saved, setSaved] = useState(false), [local, setLocal] = useState<HudElement[] | null>(null);
  const player = { ...base.player, ...o };
  const advice = recommendHud({ ...base, player });
  const els = local ?? stored ?? advice.elements;
  const area = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), drag = useRef<HudElement["id"] | null>(null);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const update = (id: HudElement["id"], p: Partial<HudElement>) => { setSaved(false); setLocal(els.map((e) => (e.id === id ? hudElementSchema.parse({ ...e, ...p }) : e))); };
  const change = (p: Partial<typeof player>) => { setO({ ...o, ...p }); setLocal(recommendHud({ ...base, player: { ...player, ...p } }).elements); setSaved(false); };
  const move = (e: PointerEvent) => { if (!drag.current) return; const r = area.current!.getBoundingClientRect(); update(drag.current, { x: clamp((e.clientX - r.left) / r.width, 0.03, 0.97), y: clamp((e.clientY - r.top) / r.height, 0.05, 0.95) }); };
  const cur = els.find((e) => e.id === sel)!;
  async function png() {
    const xml = new XMLSerializer().serializeToString(svg.current!), img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
    await img.decode();
    const c = document.createElement("canvas"); c.width = 1600; c.height = 720;
    c.getContext("2d")!.drawImage(img, 0, 0, 1600, 720);
    c.toBlob((b) => b && download(b, "ggsensi-hud.png"));
  }
  if (!mounted) return <PageTitle title={t("nav.hud")} sub={t("hud.sub")} />;
  return (
    <div className="space-y-6">
      <PageTitle title={t("nav.hud")} sub={t("hud.sub")} />
      <div className="grid gap-5 md:grid-cols-3">
        <Choice label={t("f.fingers")} options={[2, 3, 4, 5, 6] as const} value={player.fingers} name={String} onChange={(fingers) => change({ fingers })} />
        <Choice label={t("f.hand")} options={OPTIONS.hand} value={player.hand} name={(v) => td(`opt.hand.${v}`)} onChange={(hand) => change({ hand })} />
        <Choice label={t("f.drag")} options={["short", "straight", "long"] as const} value={player.drag} name={(v) => td(`opt.drag.${v}`)} onChange={(d) => change({ drag: d })} />
      </div>
      <div ref={area} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} className="relative aspect-[20/9] w-full touch-none select-none overflow-hidden rounded-2xl border border-line">
        <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 450" width="1000" height="450" className="absolute inset-0 size-full" aria-hidden>
          <rect width="1000" height="450" fill="#0d0b14" /><path d="M0 300L180 220 330 270 520 190 700 260 1000 200V450H0z" fill="#181425" />
          {grid && <path d={[...Array(19)].map((_, i) => `M${(i + 1) * 50} 0V450`).join("") + [...Array(8)].map((_, i) => `M0 ${(i + 1) * 50}H1000`).join("")} stroke="#a855f7" strokeOpacity=".12" />}
          <path d="M500 212v10M500 228v10M487 225h10M503 225h10" stroke="#fff" strokeWidth="2" />
          {els.map((e) => { const r = e.size * 2.25; return <g key={e.id} opacity={e.opacity} transform={`translate(${e.x * 1000} ${e.y * 450})`}><circle r={r} fill={e.id === "fire" ? "#7c3aed" : "#2a2340"} stroke="#ddd6fe" strokeWidth="2" /><path d={ART[e.id]} transform={`scale(${r / 15}) translate(-12 -12)`} fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></g>; })}
        </svg>
        {els.map((e) => <button key={e.id} type="button" aria-label={t("hud.item", { name: td(`hud.${e.id}`), x: Math.round(e.x * 100), y: Math.round(e.y * 100) })} aria-pressed={sel === e.id}
          onPointerDown={(ev) => { setSel(e.id); drag.current = e.id; area.current!.setPointerCapture(ev.pointerId); }} onFocus={() => setSel(e.id)}
          onKeyDown={(k) => { const d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[k.key]; if (d) { k.preventDefault(); update(e.id, { x: clamp(e.x + d[0]!, 0.03, 0.97), y: clamp(e.y + d[1]!, 0.05, 0.95) }); } }}
          className={cx("absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full", sel === e.id && "outline-2 outline-dashed outline-offset-2 outline-white")} style={{ left: `${e.x * 100}%`, top: `${e.y * 100}%`, width: `${e.size * 0.45}%`, minWidth: 28 }} />)}
      </div>
      <Card title={td(`hud.${sel}`)}><div className="grid gap-4 sm:grid-cols-2">
        <label>{t("hud.size")} <span className="num text-mute">{cur.size}%</span><input type="range" min={4} max={30} value={cur.size} style={{ "--fill": `${((cur.size - 4) / 26) * 100}%` } as React.CSSProperties} onChange={(e) => update(sel, { size: e.target.valueAsNumber })} /></label>
        <label>{t("hud.opacity")} <span className="num text-mute">{Math.round(cur.opacity * 100)}%</span><input type="range" min={10} max={100} value={Math.round(cur.opacity * 100)} style={{ "--fill": `${cur.opacity * 100}%` } as React.CSSProperties} onChange={(e) => update(sel, { opacity: e.target.valueAsNumber / 100 })} /></label>
      </div></Card>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={() => { hudCell.set(els); setSaved(true); }}>{t(saved ? "hud.saved" : "hud.save")}</button>
        <button type="button" className="btn" onClick={() => void png()}><Download size={18} aria-hidden />PNG</button>
        <button type="button" className="btn" onClick={() => download(new Blob([JSON.stringify({ app: "ggsensi-hud", elements: els }, null, 2)], { type: "application/json" }), "ggsensi-hud.json")}><Download size={18} aria-hidden />JSON</button>
        <button type="button" className="btn" aria-pressed={grid} onClick={() => setGrid(!grid)}>{t(grid ? "hud.gridOff" : "hud.gridOn")}</button>
        <button type="button" className="btn" onClick={() => { hudCell.set(null); setLocal(null); setO({}); setSaved(false); }}><RotateCcw size={18} aria-hidden />{t("hud.reset")}</button>
      </div>
      <Card title={t("hud.reason")}><p className="mb-2">{t("hud.fireSize")}: <b className="num">{advice.fireSize}%</b> · {t("hud.opacity")}: <b className="num">{advice.opacity}%</b> · {t("hud.room")}: <b className="num">{advice.dragRoom}%</b></p><ul className="space-y-2 text-lav">{advice.notes.map((n) => <li key={n.key}>{msg(n)}</li>)}</ul></Card>
      <Notice>{t("hud.note")}</Notice>
    </div>
  );
}
