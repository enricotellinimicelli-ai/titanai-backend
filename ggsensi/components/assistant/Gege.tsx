import { useId } from "react";
import { cx } from "../ui";

const GG = ["M11 8H30L25 17H14L11 21V43L14 47H21V37H15L20 28H30V56H11L2 47V17Z", "M43 8H62L57 17H46L43 21V43L46 47H53V37H47L52 28H62V56H43L34 47V17Z"];
const SCREEN = "M-128-128H108L138-98V32L108 64H-108L-138 34V-118Z";
const INK = "#160a2b";
const PALM = "M-34 6C-52-10-44-26-28-16L-22-46C-20-62 0-62 0-46L2-52C6-66 24-62 22-46L22-38C30-48 42-40 38-26L34 10C30 34 14 42-4 42C-22 42-30 24-34 6Z";
const FIST = "M-34-8C-38-36 30-44 38-10C44 30 26 40 0 40C-26 40-34 22-34-8Z";
export type GegeAct = "idle" | "wave" | "hop" | "aura" | "think";

/** The GGSENSI mascot. Every movement is a CSS transform chosen by `act`; see `.gege` in globals.css. */
export function Gege({ act = "idle", className }: { act?: GegeAct; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="-300 -385 600 820" className={cx("gege", className)} data-act={act} aria-hidden>
      <defs>
        <linearGradient id={`${id}a`} x2=".5" y2="1"><stop stopColor="#d9a8ff" /><stop offset=".45" stopColor="#a24bf5" /><stop offset="1" stopColor="#6a25d0" /></linearGradient>
        <linearGradient id={`${id}b`} x2=".4" y2="1"><stop stopColor="#2b1650" /><stop offset="1" stopColor="#0a0514" /></linearGradient>
      </defs>
      <ellipse className="gege-aura" cy="20" rx="285" ry="370" fill="#a855f7" />
      <ellipse cy="408" rx="180" ry="20" opacity=".45" />
      <g className="gege-all" stroke={INK} strokeWidth="13" strokeLinejoin="round">
        {[-66, 66].map((x) => <path key={x} d={`M${x - 50} 402C${x - 58} 344 ${x + 58} 344 ${x + 50} 402Z`} fill="#f5f0ff" />)}
        <path d="M-112 150C-150 220-144 330-122 366H122C144 330 150 220 112 150Z" fill={`url(#${id}a)`} />
        <g transform="translate(-58 206) scale(1.82)" fill="#fff" stroke="none">{GG.map((d) => <path key={d} d={d} />)}</g>
        <g className="gege-head">
          <path d="M-196-120C-196-330 196-330 196-120" fill="none" strokeWidth="52" /><path d="M-196-120C-196-330 196-330 196-120" fill="none" stroke="#7c3aed" strokeWidth="26" />
          <path className="gege-ear" d="M-150-196L-186-352L-62-232Z" fill={`url(#${id}a)`} /><path d="M150-196L186-352L62-232Z" fill={`url(#${id}a)`} />
          <path d="M-126-240H140L192-188V104L134 156H-134L-192 98V-174Z" fill={`url(#${id}a)`} />
          <path d="M-112-222H20L-6-198H-100L-150-150V-184Z" fill="#fff" opacity=".45" stroke="none" />
          <path d={SCREEN} fill={`url(#${id}b)`} />
          <g className="gege-face" stroke="none" fill="#d8a8ff">
            <g className="gege-eyes"><ellipse cx="-62" cy="-48" rx="24" ry="34" /><ellipse cx="62" cy="-48" rx="24" ry="34" /><circle cx="-54" cy="-60" r="8" fill="#fff" /><circle cx="70" cy="-60" r="8" fill="#fff" /></g>
            <g className="gege-aim" fill="none" stroke="#7df9ff" strokeWidth="11">{[-62, 62].map((x) => <g key={x} transform={`translate(${x} -48)`}><g className="gege-reticle"><circle r="30" /><path d="M0-44v18M0 44v-18M-44 0h18M44 0h-18" /></g></g>)}</g>
            <path d="M-42 6Q0 14 42 6Q34 48 0 48Q-34 48-42 6Z" />
          </g>
          <path className="gege-shades" d="M-136-86H136V-62H124L108-8H28L14-58H-14L-28-8H-108L-124-62H-136Z" fill="#050208" stroke="#fff" strokeWidth="8" />
          {[-196, 196].map((x) => <g key={x} transform={`translate(${x} -96)`}><rect x="-38" y="-66" width="76" height="132" rx="34" fill="#5b21b6" /><circle r="20" fill="#0d0718" stroke="#e9d5ff" strokeWidth="8" /></g>)}
        </g>
        <path d={FIST} transform="translate(-215 170) scale(1.25)" fill="#fff" />
        <g transform="translate(222 150)"><g className="gege-hand"><path d={PALM} transform="scale(1.3)" fill="#fff" /></g></g>
      </g>
    </svg>
  );
}
