"use client";
import { useSyncExternalStore } from "react";

/** Small typed localStorage cell that React can subscribe to and SSR can render. */
export interface Cell<T> { get(): T; set(v: T): void; subscribe(fn: () => void): () => void; initial: T }
const cells: { reload(): void }[] = [];
export function cell<T>(key: string, initial: T, parse: (raw: unknown) => T): Cell<T> {
  let value: T | undefined;
  const subs = new Set<() => void>();
  const read = (): T => { try { const raw = localStorage.getItem(key); return raw === null ? initial : parse(JSON.parse(raw)); } catch { return initial; } };
  const reload = () => { value = undefined; subs.forEach((f) => f()); };
  cells.push({ reload });
  if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === key || e.key === null) reload(); });
  return {
    initial,
    get: () => (value === undefined ? (value = read()) : value),
    set(v) { value = v; try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode: keep in memory */ } subs.forEach((f) => f()); },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
export const useCell = <T,>(c: Cell<T>) => useSyncExternalStore(c.subscribe, c.get, () => c.initial);
export function clearLocal() {
  for (const k of Object.keys(localStorage)) if (k.startsWith("gg.")) localStorage.removeItem(k);
  cells.forEach((c) => c.reload());
}
const noop = () => () => undefined;
/** False during SSR and hydration, true afterwards. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
const online = (fn: () => void) => { addEventListener("online", fn); addEventListener("offline", fn); return () => { removeEventListener("online", fn); removeEventListener("offline", fn); }; };
export const useOnline = () => useSyncExternalStore(online, () => navigator.onLine, () => true);
