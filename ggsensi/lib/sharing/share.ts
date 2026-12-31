import { getWeapon } from "@/data/weapons";
import { COMPONENTS, shareSchema, type SavedConfig, type SharePayload } from "@/lib/validation/schemas";

export function toShare(c: SavedConfig, nick = ""): SharePayload {
  const { device, weapons, fire } = c.state.input;
  return { v: 1, values: c.values, weapons: weapons.map((w) => w.id), device: `${device.brand} ${device.model}`.trim().slice(0, 60), nick, fire: fire.size };
}
export function encodeShare(p: SharePayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decodeShare(s: string): SharePayload | null {
  if (s.length > 4000) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return shareSchema.parse(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
  } catch { return null; }
}
export function shareText(p: SharePayload, td: (k: string) => string): string {
  return [
    `GGSENSI — ${td("share.mine")}`, "",
    ...(p.device ? [`${td("share.device")}: ${p.device}`] : []),
    `${td("share.weapons")}: ${p.weapons.map((w) => getWeapon(w).name).join(", ")}`,
    ...COMPONENTS.map((c) => `${td(`comp.${c}`)}: ${p.values[c]}`),
    ...(p.fire ? [`${td("share.fire")}: ${p.fire}%`] : []),
  ].join("\n");
}
