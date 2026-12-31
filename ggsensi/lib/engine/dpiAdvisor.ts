import type { SensiInput } from "@/lib/validation/schemas";
import type { Message } from "./sensitivityEngine";

/** Largest change ever suggested to Android's smallest width, relative to the noted original. */
export const MAX_DENSITY_CHANGE = 0.1;
export interface DpiAdvice { kind: "android" | "iphone" | "emulator"; notes: Message[]; range: [number, number] | null }

/** Effective mouse sensitivity. Comparable only within the same emulator and resolution. */
export const effectiveDpi = (dpi: number, sens: number) => Math.round(dpi * sens * 100) / 100;
/** Emulator sensitivity that keeps effective DPI constant after changing the mouse DPI. */
export const matchSensitivity = (oldDpi: number, sens: number, newDpi: number) => Math.round(((oldDpi * sens) / newDpi) * 1000) / 1000;

export function adviseDpi(input: SensiInput): DpiAdvice {
  if (input.platform === "iphone") return { kind: "iphone", notes: [{ key: "dpi.iphone" }], range: null };
  if (input.platform === "emulator") {
    const e = input.emulator;
    const notes: Message[] = [{ key: "dpi.emuSeparate" }];
    if (e?.mouseDpi && e.sensX) notes.push({ key: "dpi.emuEffective", params: { value: effectiveDpi(e.mouseDpi, e.sensX) } });
    if (e?.sensX && e.sensY && e.sensX !== e.sensY) notes.push({ key: "dpi.emuRatio", params: { ratio: (e.sensY / e.sensX).toFixed(2) } });
    if (e?.acceleration) notes.push({ key: "dpi.emuAccel" });
    return { kind: "emulator", notes, range: null };
  }
  const w = input.device.smallestWidth;
  const notes: Message[] = [{ key: "dpi.keep" }];
  if (input.device.dpiMode === "custom") notes.push({ key: "dpi.custom" });
  return { kind: "android", notes, range: w && input.device.dpiMode === "default" ? [Math.round(w * (1 - MAX_DENSITY_CHANGE)), Math.round(w * (1 + MAX_DENSITY_CHANGE))] : null };
}
