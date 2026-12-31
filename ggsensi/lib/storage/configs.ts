"use client";
import { openDB } from "idb";
import { useSyncExternalStore } from "react";
import { ALGORITHM_VERSION, compute } from "@/lib/engine/sensitivityEngine";
import { configSchema, exportSchema, type EngineState, type SavedConfig } from "@/lib/validation/schemas";
import { activeConfig, hudCell } from "./settings";

const db = () => openDB("ggsensi", 1, { upgrade(d) { d.createObjectStore("configs", { keyPath: "id" }); } });
let list: SavedConfig[] | null = null;
let loading = false;
const subs = new Set<() => void>();
async function refresh() {
  try {
    const rows = (await (await db()).getAll("configs")) as unknown[];
    list = rows.flatMap((r) => { const p = configSchema.safeParse(r); return p.success ? [p.data] : []; }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch { list ??= []; }
  subs.forEach((f) => f());
}
function subscribe(fn: () => void) {
  subs.add(fn);
  if (!loading) { loading = true; void refresh(); }
  return () => subs.delete(fn);
}
/** null while loading. Newest first. */
export const useConfigs = () => useSyncExternalStore(subscribe, () => list, () => null);

export async function saveConfig(c: SavedConfig) { await (await db()).put("configs", configSchema.parse(c)); await refresh(); }
export async function deleteConfig(id: string) { await (await db()).delete("configs", id); await refresh(); }
export async function clearConfigs() { await (await db()).clear("configs"); await refresh(); }

/** Stores a state as a new version and makes it the current one. */
export async function saveVersion(state: EngineState, name: string, parent: SavedConfig | null = null, feedback?: string): Promise<SavedConfig> {
  const c = configSchema.parse({
    id: crypto.randomUUID(), parentId: parent?.id ?? null, name: name.slice(0, 60), createdAt: new Date().toISOString(), algorithm: ALGORITHM_VERSION,
    state, values: compute(state).values, previous: parent?.values ?? state.input.current, hud: parent?.hud ?? hudCell.get(),
    feedback: [...(parent?.feedback ?? []), ...(feedback ? [feedback.slice(0, 500)] : [])].slice(-50), rating: null, favorite: false,
  });
  await saveConfig(c);
  activeConfig.set(c.id);
  return c;
}
export const exportConfigs = (configs: SavedConfig[]) => JSON.stringify({ app: "ggsensi", version: 1, configs }, null, 2);
/** Validates everything first, so a bad file changes nothing. Existing ids are replaced. */
export async function importConfigs(text: string): Promise<number> {
  if (text.length > 5_000_000) throw new Error("too_large");
  const { configs } = exportSchema.parse(JSON.parse(text));
  // Values are recomputed rather than trusted.
  const checked = configs.map((c) => ({ ...c, values: compute(c.state).values }));
  const tx = (await db()).transaction("configs", "readwrite");
  await Promise.all([...checked.map((c) => tx.store.put(c)), tx.done]);
  await refresh();
  return checked.length;
}
