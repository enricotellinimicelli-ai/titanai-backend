import { useId } from "react";

/** Two angular Gs with diagonal cuts; the gap between them carries crosshair ticks. 64×64 box. */
export const LOGO_PATHS = [
  "M11 8H30L25 17H14L11 21V43L14 47H21V37H15L20 28H30V56H11L2 47V17Z",
  "M43 8H62L57 17H46L43 21V43L46 47H53V37H47L52 28H62V56H43L34 47V17Z",
  "M31 0h2v5h-2zM31 59h2v5h-2z",
];
export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  // Unique per instance: a gradient inside a hidden copy of the logo does not render.
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d8b4fe" /><stop offset=".5" stopColor="#a855f7" /><stop offset="1" stopColor="#7c3aed" /></linearGradient></defs>
      {LOGO_PATHS.map((d) => <path key={d} d={d} fill={`url(#${id})`} />)}
    </svg>
  );
}
export function Logo() {
  return <span className="flex items-center gap-2.5"><LogoMark /><span className="font-display text-xl font-bold tracking-tight">GG<span className="text-glow">SENSI</span></span></span>;
}
