"use client";
import { useState } from "react";
import { Search, Star, Target, X } from "lucide-react";
import { CATEGORIES, WEAPONS, getWeapon, type WeaponCategory } from "@/data/weapons";
import { useT } from "@/lib/i18n";
import { useCell } from "@/lib/storage/local";
import { favoriteWeapons, recentWeapons } from "@/lib/storage/settings";
import { primaryComponent } from "@/lib/engine/sensitivityEngine";
import type { WeaponChoice } from "@/lib/validation/schemas";
import { WeaponArt } from "@/components/art";
import { Card, Choice, Notice, cx } from "@/components/ui";

type Filter = "featured" | "favorites" | "recent" | "all" | WeaponCategory;
const SCOPES = ["general", "redDot", "scope2x", "scope4x", "sniper"] as const;
const MAX = 5;

export function WeaponPicker({ weapons, priority, mode, onChange, onMode }: { weapons: WeaponChoice[]; priority: string | null; mode: "individual" | "combined"; onChange: (w: WeaponChoice[], priority: string | null) => void; onMode: (m: "individual" | "combined") => void }) {
  const { t, td } = useT();
  const fav = useCell(favoriteWeapons), recent = useCell(recentWeapons);
  const [q, setQ] = useState(""), [filter, setFilter] = useState<Filter>("featured");
  const has = (id: string) => weapons.some((w) => w.id === id);
  const toggle = (id: string) => {
    if (has(id)) { const next = weapons.filter((w) => w.id !== id); onChange(next, priority === id ? (next[0]?.id ?? null) : priority); }
    else if (weapons.length < MAX) onChange([...weapons, { id, importance: 3, scope: null }], priority ?? id);
  };
  const patch = (id: string, p: Partial<WeaponChoice>) => onChange(weapons.map((w) => (w.id === id ? { ...w, ...p } : w)), priority);
  const text = q.trim().toLowerCase();
  const list = WEAPONS.filter((w) => text ? [w.name, ...w.aliases].some((n) => n.toLowerCase().includes(text))
    : filter === "all" || (filter === "featured" ? w.featured : filter === "favorites" ? fav.includes(w.id) : filter === "recent" ? recent.includes(w.id) : w.category === filter));
  return (
    <div className="space-y-5">
      <label className="relative block"><span className="sr-only">{t("wp.search")}</span><Search size={19} className="absolute left-3.5 top-3.5 text-mute" aria-hidden /><input type="search" className="field pl-11!" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("wp.search")} /></label>
      <div className="flex flex-wrap gap-2">{(["featured", "all", "favorites", "recent", ...CATEGORIES] as Filter[]).map((f) => <button key={f} type="button" className="chip" aria-pressed={!text && filter === f} onClick={() => { setQ(""); setFilter(f); }}>{td(`wpf.${f}`)}</button>)}</div>
      <div className="flex items-center justify-between"><p role="status"><b className="num">{weapons.length}/{MAX}</b> <span className="text-mute">{t("wp.selected")}</span></p>
        {weapons.length > 0 && <button type="button" className="btn" onClick={() => onChange([], null)}><X size={17} aria-hidden />{t("wp.clear")}</button>}</div>
      {!list.length && <p className="py-6 text-center text-mute">{t("wp.none")}</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((w) => { const on = has(w.id), full = !on && weapons.length >= MAX, star = fav.includes(w.id); return (
          <li key={w.id} className="relative">
            <button type="button" aria-pressed={on} disabled={full} onClick={() => toggle(w.id)} className={cx("card flex h-full w-full flex-col items-start gap-1 text-left transition-[border-color,background-color,transform] active:scale-[.97] disabled:opacity-40", on && "border-glow! bg-deep/30!")}>
              <WeaponArt category={w.category} className={cx("mb-2 h-11 transition-colors", on ? "text-glow" : "text-violet/70")} />
              <b className="font-display text-lg">{w.name}</b>
              <span className="text-sm text-mute">{td(`wpf.${w.category}`)}</span>
              <span className="text-sm text-mute">{td(`fire.${w.fire}`)} · {td(`opt.distance.${w.range}`)}</span>
            </button>
            <button type="button" aria-label={t("wp.fav", { weapon: w.name })} aria-pressed={star} onClick={() => favoriteWeapons.set(star ? fav.filter((x) => x !== w.id) : [...fav, w.id])} className="absolute right-1 top-1 grid size-11 place-items-center"><Star size={18} className={star ? "fill-warn text-warn" : "text-mute"} /></button>
          </li>); })}
      </ul>
      {weapons.length > 0 && <>
        <Card title={t("wp.adjust")}><p className="mb-4 text-sm text-mute">{t("wp.adjust.sub")}</p><ul className="divide-y divide-line">
          {weapons.map((w) => { const info = getWeapon(w.id), main = priority === w.id; return (
            <li key={w.id} className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[9rem_1fr_1fr_auto] sm:items-end">
              <b className="font-display text-lg">{info.name}</b>
              <label className="text-sm"><span className="text-mute">{t("wp.scope")}</span><select className="field mt-1" value={primaryComponent(w)} onChange={(e) => patch(w.id, { scope: e.target.value as WeaponChoice["scope"] })}>{SCOPES.map((s) => <option key={s} value={s}>{td(s === "general" ? "wp.noScope" : `comp.${s}`)}</option>)}</select></label>
              <label className="text-sm"><span className="text-mute">{t("wp.importance")}</span><select className="field mt-1" value={w.importance} onChange={(e) => patch(w.id, { importance: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{td(`wp.imp.${n}`)}</option>)}</select></label>
              <button type="button" className="chip flex items-center justify-center gap-2" aria-pressed={main} onClick={() => onChange(weapons, w.id)}><Target size={17} aria-hidden />{t("wp.priority")}</button>
            </li>); })}
        </ul></Card>
        <Choice label={t("f.calcMode")} options={["combined", "individual"] as const} value={mode} name={(m) => td(`opt.calcMode.${m}`)} onChange={onMode} />
        <Notice>{t(mode === "combined" ? "wp.combinedNote" : "wp.individualNote")}</Notice>
      </>}
    </div>
  );
}
