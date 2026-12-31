"use client";
import { useSyncExternalStore } from "react";
import pt from "@/locales/pt-BR";
import type { Message } from "@/lib/engine/sensitivityEngine";
import { settings } from "./storage/settings";

export type Key = keyof typeof pt;
export type Dictionary = Record<Key, string>;
export const LOCALES = ["pt-BR", "en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
/** Add a right-to-left locale here and the document direction follows. */
const RTL: readonly string[] = ["ar", "he", "fa"];

const loaders: Record<Locale, () => Promise<{ default: Dictionary }>> = {
  "pt-BR": async () => ({ default: pt }), en: () => import("@/locales/en"), es: () => import("@/locales/es"),
};
interface I18n { locale: Locale; dict: Dictionary }
const initial: I18n = { locale: "pt-BR", dict: pt };
let state = initial;
const subs = new Set<() => void>();
function wanted(): Locale {
  const s = settings.get().locale;
  if (s !== "auto") return s;
  const l = navigator.language.toLowerCase();
  return l.startsWith("pt") ? "pt-BR" : l.startsWith("es") ? "es" : "en";
}
async function sync() {
  const locale = wanted();
  if (locale === state.locale) return;
  const { default: dict } = await loaders[locale]();
  if (locale !== wanted()) return;
  state = { locale, dict };
  document.documentElement.lang = locale;
  document.documentElement.dir = RTL.includes(locale.slice(0, 2)) ? "rtl" : "ltr";
  subs.forEach((f) => f());
}
let started = false;
function subscribe(fn: () => void) {
  subs.add(fn);
  if (!started) { started = true; settings.subscribe(() => void sync()); void sync(); }
  return () => subs.delete(fn);
}
export function format(dict: Dictionary, key: string, params?: Message["params"]): string {
  const text = (dict as Record<string, string>)[key] ?? key;
  return params ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? "")) : text;
}
export function useT() {
  const { locale, dict } = useSyncExternalStore(subscribe, () => state, () => initial);
  return {
    locale,
    t: (key: Key, params?: Message["params"]) => format(dict, key, params),
    /** For keys built at runtime (options, engine messages). Covered by tests/unit/locales.test.ts. */
    td: (key: string, params?: Message["params"]) => format(dict, key, params),
    msg: (m: Message) => format(dict, m.key, m.params),
  };
}
