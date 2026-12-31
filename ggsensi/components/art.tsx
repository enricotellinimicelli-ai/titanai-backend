import type { WeaponCategory } from "@/data/weapons";

/** Original category silhouettes, not depictions of specific in-game models. */
const GUNS: Record<WeaponCategory, string> = {
  smg: "M6 14h34v-3h12v3h10v5H44l-3 4h-6l-3 13h-7l3-13h-5l-4 9h-7l4-9H6z",
  shotgun: "M4 15h52v-3h38v4H60v5H40l-6 4H24L8 32H2l4-12z",
  rifle: "M2 14h20l4-4h30v3h36v4H66v4H54l-5 14h-8l4-13H34l-5 9h-7l4-10-20 7H2z",
  marksman: "M2 16h22l3-3h10V8h22v5h6v2h31v3H64v4H50l-4 9h-7l3-9H30l-6 8h-6l3-8-15 6H2z",
  pistol: "M22 12h48v9H46l-3 5h-8l-5 14H18l6-19h-4z",
  sniper: "M2 18h24l4-3h8V7h26v5h-4v3h36v3H60v4H46l-3 8h-7l2-8H28l-20 8H2z",
};
export function WeaponArt({ category, className }: { category: WeaponCategory; className?: string }) {
  return <svg viewBox="0 0 98 42" className={className} aria-hidden><path d={GUNS[category]} fill="currentColor" /></svg>;
}
const DRAGS: Record<string, string> = { straight: "M24 44V8", diagonal: "M12 44L36 10", j: "M14 32C14 46 28 46 28 32V8", short: "M24 40V24", long: "M24 46V4", unknown: "M17 18a7 7 0 1 1 9 7c-2 1-2 3-2 6M24 38v1" };
export function DragArt({ kind }: { kind: string }) {
  const end = { straight: [24, 8], diagonal: [36, 10], j: [28, 8], short: [24, 24], long: [24, 4] }[kind];
  return (
    <svg viewBox="0 -2 48 52" width="44" height="48" fill="none" stroke="#c084fc" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={DRAGS[kind]} />{end && <path d={`M${end[0]! - 6} ${end[1]! + 6}l6-6 6 6`} transform={kind === "diagonal" ? `rotate(35 ${end[0]} ${end[1]})` : undefined} />}
    </svg>
  );
}
export function Reticle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} fill="none" aria-hidden>
      <defs><radialGradient id="ret"><stop stopColor="#a855f7" stopOpacity=".35" /><stop offset="1" stopColor="#a855f7" stopOpacity="0" /></radialGradient></defs>
      <circle cx="200" cy="200" r="195" fill="url(#ret)" />
      <g className="origin-center animate-spin-slow"><circle cx="200" cy="200" r="168" stroke="#8b5cf6" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 14" /><path d="M200 18l9 16h-18zM200 382l9-16h-18z" fill="#c084fc" /></g>
      <path d="M120 80h44l14 14M280 320h-44l-14-14M80 280v-44l14-14M320 120v44l-14 14" stroke="#c084fc" strokeWidth="5" />
      <circle cx="200" cy="200" r="88" stroke="#a855f7" strokeWidth="2.5" />
      <path d="M200 82v76M200 242v76M82 200h76M242 200h76" stroke="#ddd6fe" strokeWidth="4" />
      <path d="M200 192l8 8-8 8-8-8z" fill="#fff" />
    </svg>
  );
}
export function Radar({ progress }: { progress: number }) {
  return (
    <div className="relative mx-auto grid size-60 place-items-center">
      <svg viewBox="0 0 200 200" className="absolute inset-0" fill="none" aria-hidden>
        {[34, 60, 86].map((r) => <circle key={r} cx="100" cy="100" r={r} stroke="#8b5cf6" strokeOpacity=".35" />)}
        <g className="origin-center animate-sweep"><path d="M100 100V14A86 86 0 0 1 174 57z" fill="#a855f7" fillOpacity=".28" /></g>
        <circle cx="100" cy="100" r="96" stroke="#2a2340" strokeWidth="4" />
        <circle cx="100" cy="100" r="96" stroke="#c084fc" strokeWidth="4" pathLength="100" strokeDasharray={`${progress} 100`} transform="rotate(-90 100 100)" />
      </svg>
      <span className="num text-4xl font-bold">{progress}%</span>
    </div>
  );
}
export function LineChart({ series, labels, max, label }: { series: { name: string; color: string; points: number[] }[]; labels: string[]; max: number; label: string }) {
  const W = 600, H = 200, n = labels.length;
  const x = (i: number) => (n < 2 ? W / 2 : 40 + (i * (W - 60)) / (n - 1)), y = (v: number) => H - 24 - (v / max) * (H - 44);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label}: ${series.map((s) => `${s.name} ${s.points.join(", ")}`).join("; ")}`}>
        {[0, 0.5, 1].map((f) => <g key={f}><line x1="40" x2={W - 20} y1={y(max * f)} y2={y(max * f)} stroke="#2a2340" /><text x="32" y={y(max * f) + 4} textAnchor="end" fontSize="13" fill="#a1a1b5" className="num">{max * f}</text></g>)}
        {series.map((s) => <g key={s.name}><polyline fill="none" stroke={s.color} strokeWidth="2.5" points={s.points.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />{s.points.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="4.5" fill={s.color} stroke="#181425" strokeWidth="2"><title>{`${s.name} · ${labels[i]}: ${v}`}</title></circle>)}</g>)}
        {n > 0 && <><text x="40" y={H - 4} fontSize="13" fill="#a1a1b5">{labels[0]}</text>{n > 1 && <text x={W - 20} y={H - 4} textAnchor="end" fontSize="13" fill="#a1a1b5">{labels[n - 1]}</text>}</>}
      </svg>
      {series.length > 1 && <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">{series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}</figcaption>}
    </figure>
  );
}
