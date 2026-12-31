import type { Component } from "@/lib/validation/schemas";

export type WeaponCategory = "smg" | "shotgun" | "rifle" | "marksman" | "pistol" | "sniper";
export type FireMode = "auto" | "burst" | "single";
export type Range = "short" | "mid" | "long";

export interface Weapon {
  id: string;
  name: string;
  category: WeaponCategory;
  fire: FireMode;
  range: Range;
  featured: boolean;
  /** Scope that comes fixed on the weapon, per Garena's weapon page. */
  builtIn: Component | null;
  /** Other spellings players use, matched after accent/punctuation removal. */
  aliases: string[];
}

const BUILT_IN: Record<string, Component> = { xm8: "scope2x", m500: "scope2x" };

/**
 * Qualitative catalogue; names and categories checked on ff.garena.com on 2026-12-31 (PARAFAL not found there). No damage/recoil figures are stored because none could be
 * verified against an official source (see SOURCES.md). Nothing here is a multiplier.
 */
const rows: [string, string, WeaponCategory, FireMode, Range, boolean, string[]?][] = [
  ["ump", "UMP", "smg", "auto", "short", true],
  ["mp40", "MP40", "smg", "auto", "short", true, ["mp 40"]],
  ["mp5", "MP5", "smg", "auto", "short", false, ["mp 5"]],
  ["thompson", "Thompson", "smg", "auto", "short", false],
  ["mac10", "MAC10", "smg", "auto", "short", false, ["mac 10"]],
  ["vector", "Vector", "smg", "auto", "short", false],
  ["m1014", "M1014", "shotgun", "single", "short", true, ["m 1014", "1014"]],
  ["m1887", "M1887", "shotgun", "single", "short", true, ["m 1887", "1887"]],
  ["mag7", "MAG-7", "shotgun", "auto", "short", false, ["mag 7"]],
  ["chargebuster", "Charge Buster", "shotgun", "single", "short", false, ["charge buster"]],
  ["xm8", "XM8", "rifle", "auto", "mid", true, ["xm 8"]],
  ["scar", "SCAR", "rifle", "auto", "mid", true],
  ["ak47", "AK47", "rifle", "auto", "mid", false, ["ak 47", "ak"]],
  ["m4a1", "M4A1", "rifle", "auto", "mid", false, ["m4"]],
  ["groza", "Groza", "rifle", "auto", "mid", false],
  ["parafal", "PARAFAL", "rifle", "auto", "mid", true],
  ["aug", "AUG", "rifle", "auto", "mid", false],
  ["famas", "FAMAS", "rifle", "burst", "mid", false],
  ["woodpecker", "Woodpecker", "marksman", "single", "long", true, ["wood pecker", "pica pau"]],
  ["ac80", "AC80", "marksman", "single", "long", true, ["ac 80"]],
  ["svd", "SVD", "marksman", "single", "long", false],
  ["deagle", "Desert Eagle", "pistol", "single", "mid", true, ["desert", "deagle"]],
  ["m500", "M500", "pistol", "single", "long", false, ["m 500"]],
  ["usp2", "USP-2", "pistol", "single", "short", false, ["usp 2", "usp"]],
  ["awm", "AWM", "sniper", "single", "long", false],
  ["m82b", "M82B", "sniper", "single", "long", false, ["m82", "m 82b"]],
];

export const WEAPONS: Weapon[] = rows.map(([id, name, category, fire, range, featured, aliases = []]) => ({
  id, name, category, fire, range, featured, aliases, builtIn: BUILT_IN[id] ?? null,
}));
export const WEAPON_IDS = WEAPONS.map((w) => w.id);
const byId = new Map(WEAPONS.map((w) => [w.id, w]));
export function getWeapon(id: string): Weapon {
  const w = byId.get(id);
  if (!w) throw new Error(`Unknown weapon: ${id}`);
  return w;
}
export const CATEGORIES: WeaponCategory[] = ["smg", "shotgun", "rifle", "marksman", "pistol", "sniper"];

/** The sniper slider belongs to sniper rifles, which in turn do not take the ordinary scopes. */
export type ScopeChoice = Exclude<Component, "freeLook">;
export const scopesFor = (id: string): ScopeChoice[] => (getWeapon(id).category === "sniper" ? ["general", "sniper"] : ["general", "redDot", "scope2x", "scope4x"]);
export const fits = (id: string, c: Component | null): boolean => c !== null && (scopesFor(id) as Component[]).includes(c);

/** Which sensitivity a category is mostly used with when the player has not said otherwise. */
export const DEFAULT_COMPONENT: Record<WeaponCategory, Component> = {
  smg: "general", shotgun: "general", pistol: "general", rifle: "redDot", marksman: "scope4x", sniper: "sniper",
};

/**
 * Relevance of each sensitivity slider to a category (0 = never touches it).
 * Project heuristic, used only to weight averages — never to change a value by itself.
 */
export const RELEVANCE: Record<WeaponCategory, Record<Component, number>> = {
  smg: { general: 1, redDot: 0.5, scope2x: 0.2, scope4x: 0, sniper: 0, freeLook: 0 },
  shotgun: { general: 1, redDot: 0, scope2x: 0, scope4x: 0, sniper: 0, freeLook: 0 },
  rifle: { general: 0.7, redDot: 1, scope2x: 0.7, scope4x: 0.4, sniper: 0, freeLook: 0 },
  marksman: { general: 0.4, redDot: 0.7, scope2x: 0.8, scope4x: 1, sniper: 0, freeLook: 0 },
  pistol: { general: 1, redDot: 0.2, scope2x: 0, scope4x: 0, sniper: 0, freeLook: 0 },
  sniper: { general: 0.1, redDot: 0, scope2x: 0, scope4x: 0, sniper: 1, freeLook: 0 },
};
