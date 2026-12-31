"use client";
import { z } from "zod";
import { hudElementSchema, type HudElement, type SensiDraft } from "@/lib/validation/schemas";
import { cell } from "./local";

const schema = z.object({
  locale: z.enum(["auto", "pt-BR", "en", "es"]).catch("auto"),
  effects: z.enum(["auto", "eco", "off"]).catch("auto"),
  /** Company the player allowed; switching provider asks again. */
  aiConsent: z.enum(["", "xai", "groq"]).catch(""),
  nick: z.string().max(24).catch(""),
});
export type Settings = z.infer<typeof schema>;
export const settings = cell<Settings>("gg.settings", { locale: "auto", effects: "auto", aiConsent: "", nick: "" }, (r) => schema.parse(r));
export const patchSettings = (p: Partial<Settings>) => settings.set({ ...settings.get(), ...p });

/** The draft is validated by the engine before use, so here it only has to be an object. */
export interface Draft { step: number; data: Partial<SensiDraft> }
export const draftCell = cell<Draft>("gg.draft", { step: 0, data: {} }, (r) => {
  const d = z.object({ step: z.number().int().min(0).max(6), data: z.record(z.string(), z.unknown()) }).parse(r);
  return { step: d.step, data: d.data as Partial<SensiDraft> };
});
const ids = (key: string) => cell<string[]>(key, [], (r) => z.array(z.string()).max(30).parse(r));
export const favoriteWeapons = ids("gg.weapons.fav");
export const recentWeapons = ids("gg.weapons.recent");
export const hudCell = cell<HudElement[] | null>("gg.hud", null, (r) => z.array(hudElementSchema).max(9).nullable().parse(r));
export const localUsage = cell("gg.usage", { day: "", used: 0 }, (r) => z.object({ day: z.string(), used: z.number() }).parse(r));
export const activeConfig = cell<string | null>("gg.active", null, (r) => z.string().nullable().parse(r));
