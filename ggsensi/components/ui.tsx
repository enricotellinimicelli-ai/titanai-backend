"use client";
import { useId, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { SCALE_MAX } from "@/lib/validation/schemas";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      {sub && <p className="mt-2 max-w-[60ch] text-mute">{sub}</p>}
      {children}
    </header>
  );
}
export function Card({ title, children, className, action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cx("card", className)}>
      {(title || action) && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">{title && <h2 className="text-lg font-semibold">{title}</h2>}{action}</div>}
      {children}
    </section>
  );
}
export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "ok" | "error"; children: ReactNode }) {
  const Icon = tone === "ok" ? CheckCircle2 : tone === "info" ? Info : AlertTriangle;
  const color = { info: "text-glow", warn: "text-warn", ok: "text-ok", error: "text-err" }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className="flex gap-3 rounded-xl bg-bg2/80 p-3.5 text-[0.94rem] text-lav">
      <Icon size={20} className={cx("mt-0.5 shrink-0", color)} aria-hidden /><div className="min-w-0 space-y-1">{children}</div>
    </div>
  );
}

interface ChoiceProps<T extends string | number> { label: string; hint?: string; options: readonly T[]; value: T | null | undefined; onChange: (v: T) => void; name: (v: T) => string; visual?: (v: T) => ReactNode; grid?: boolean }
export function Choice<T extends string | number>({ label, hint, options, value, onChange, name, visual, grid }: ChoiceProps<T>) {
  const id = useId();
  const current = options.findIndex((o) => o === value);
  return (
    <div className="space-y-2">
      <p id={id} className="font-medium">{label}</p>
      {hint && <p className="text-sm text-mute">{hint}</p>}
      <div role="radiogroup" aria-labelledby={id} className={grid ? "grid grid-cols-2 gap-2 sm:grid-cols-3" : "flex flex-wrap gap-2"}
        onKeyDown={(e) => {
          const d = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          const next = (Math.max(current, 0) + d + options.length) % options.length;
          onChange(options[next]!);
          (e.currentTarget.children[next] as HTMLElement).focus();
        }}>
        {options.map((o, i) => (
          <button key={o} type="button" role="radio" aria-checked={o === value} tabIndex={i === Math.max(current, 0) ? 0 : -1} onClick={() => onChange(o)} className={cx("chip", visual && "flex flex-col items-center gap-2 py-3.5")}>
            {visual?.(o)}{name(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Multi<T extends string>({ label, options, value, onChange, name }: { label: string; options: readonly T[]; value: readonly T[]; onChange: (v: T[]) => void; name: (v: T) => string }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="space-y-2">
      <p id={id} className="font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => { const on = value.includes(o); return <button key={o} type="button" className="chip" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}>{name(o)}</button>; })}
      </div>
    </div>
  );
}
export function TextField({ label, value, onChange, max = 60, hint, placeholder, area }: { label: string; value: string; onChange: (v: string) => void; max?: number; hint?: string; placeholder?: string; area?: boolean }) {
  const p = { className: "field", value, maxLength: max, placeholder, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return <label className="block space-y-1.5"><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-mute">{hint}</span>}{area ? <textarea rows={3} {...p} /> : <input type="text" {...p} />}</label>;
}
/** Empty means "I don't know". */
export function NumberField({ label, value, onChange, min, max, unit, hint, decimal, error }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void; min: number; max: number; unit?: string; hint?: string; decimal?: boolean; error: string }) {
  const bad = value != null && (value < min || value > max || (!decimal && !Number.isInteger(value)));
  const id = useId();
  return (
    <label className="block space-y-1.5">
      <span className="font-medium">{label}{unit && <span className="text-mute"> ({unit})</span>}</span>
      {hint && <span className="block text-sm text-mute">{hint}</span>}
      <input type="number" inputMode={decimal ? "decimal" : "numeric"} step={decimal ? "any" : 1} min={min} max={max} className="field num" value={value ?? ""} aria-invalid={bad} aria-describedby={bad ? id : undefined}
        onChange={(e) => onChange(e.target.value === "" || Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber)} />
      {bad && <span id={id} role="alert" className="block text-sm text-err">{error}</span>}
    </label>
  );
}
export function SliderField({ label, value, onChange, max = SCALE_MAX, min = 0, empty }: { empty?: boolean; label: string; value: number; onChange: (v: number) => void; max?: number; min?: number }) {
  const set = (n: number) => { if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, Math.round(n)))); };
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium">{label}</span>
        <input type="number" inputMode="numeric" aria-label={label} min={min} max={max} value={empty ? "" : value} placeholder="—" onFocus={(e) => e.target.select()} onChange={(e) => set(e.target.valueAsNumber)} className="field num w-24! text-center font-bold" />
      </div>
      <input type="range" aria-label={label} min={min} max={max} value={value} onChange={(e) => set(e.target.valueAsNumber)} style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
    </div>
  );
}
export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return <div className="card flex flex-col items-center gap-3 py-12 text-center"><h2 className="text-xl font-semibold">{title}</h2><p className="max-w-[46ch] text-mute">{text}</p>{children}</div>;
}
