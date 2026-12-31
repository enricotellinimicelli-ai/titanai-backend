import { DEVICES, specOf, type Device } from "@/data/devices";

/** What a web page can really learn about the phone. null = the browser does not tell. */
export interface Detected {
  platform: "android" | "iphone";
  brand: string | null; model: string | null;
  ramGb: number | null; screenInches: number | null; resolution: string; refreshHz: number | null;
  /** True when Hz comes from timing the screen instead of the model's specs. */
  hzMeasured: boolean;
  smallestWidth: number; cores: number | null; system: string | null;
}

/** Points and pixel ratio → diagonal. Several iPhones share a size, so the model stays unknown. */
const IPHONES: Record<string, number> = {
  "440x956@3": 6.9, "430x932@3": 6.7, "428x926@3": 6.7, "420x912@3": 6.5, "414x896@3": 6.5, "414x896@2": 6.1,
  "402x874@3": 6.3, "393x852@3": 6.1, "390x844@3": 6.1,
};
export const iphoneInches = (w: number, h: number, dpr: number): number | null => IPHONES[`${Math.min(w, h)}x${Math.max(w, h)}@${dpr}`] ?? null;

const RATES = [60, 90, 120, 144, 165];
/** Snaps the median frame time to a real refresh rate, or null when it matches none. */
export function rateFrom(frames: number[]): number | null {
  if (frames.length < 20) return null;
  const mid = [...frames].sort((a, b) => a - b)[Math.floor(frames.length / 2)]!;
  return RATES.find((r) => Math.abs(1000 / mid - r) / r < 0.06) ?? null;
}
function measureHz(): Promise<number | null> {
  return new Promise((done) => {
    const frames: number[] = [];
    let last = 0;
    const stop = setTimeout(() => done(null), 2500); // rAF is paused in hidden tabs
    const tick = (now: number) => {
      if (last) frames.push(now - last);
      last = now;
      if (frames.length < 70) requestAnimationFrame(tick);
      else { clearTimeout(stop); done(rateFrom(frames.slice(10))); }
    };
    requestAnimationFrame(tick);
  });
}

/** Drops a repeated brand ("Redmi" + "Redmi Note 13") and finds the checked specs, if any. */
export function matchDevice(brand: string, name: string): Device {
  const model = name.toLowerCase().startsWith(`${brand.toLowerCase()} `) ? name.slice(brand.length + 1) : name;
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return DEVICES.find((d) => same(d.brand, brand) && same(d.model, model)) ?? { brand, model, spec: specOf(brand, model) };
}
/** Older browsers and in-app browsers still carry the model; "K" is the frozen placeholder. */
export function modelFromUa(ua: string): string | null {
  const m = /Android [\d.]+; (?:[a-z]{2}-[a-z]{2}; )?([^;)]+?)(?: Build\/[^;)]*)?(?:; wv)?\)/i.exec(ua)?.[1]?.trim();
  return m && !/^(k|mobile|tablet)$/i.test(m) ? m : null;
}

/**
 * Physical diagonal, given how many CSS pixels cover the short side of a bank card.
 * ISO/IEC 7810 ID-1 cards are 85.60 × 53.98 mm.
 */
export const CARD = { short: 53.98, long: 85.6 };
export const inchesFromCard = (cardPx: number, w: number, h: number) => Math.round((Math.hypot(w, h) / (cardPx / CARD.short) / 25.4) * 10) / 10;

interface UaData { getHighEntropyValues(h: string[]): Promise<{ model?: string; platformVersion?: string }> }
export async function detectDevice(): Promise<Detected | null> {
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: UaData };
  const ua = nav.userAgent;
  const platform = /android/i.test(ua) ? "android" : /iphone|ipod/i.test(ua) ? "iphone" : null;
  if (!platform) return null;
  const { width, height } = screen, dpr = devicePixelRatio;
  const px = (n: number) => Math.round(n * dpr);
  const [hints, measured] = await Promise.all([
    nav.userAgentData?.getHighEntropyValues(["model", "platformVersion"]).catch(() => null) ?? null,
    measureHz(),
  ]);
  const base = {
    platform, resolution: `${px(Math.max(width, height))}x${px(Math.min(width, height))}`,
    smallestWidth: Math.round(Math.min(width, height)), cores: nav.hardwareConcurrency || null,
  } as const;
  if (platform === "iphone") {
    const ios = /OS (\d+)_(\d+)/.exec(ua);
    return { ...base, brand: "Apple", model: null, ramGb: null, screenInches: iphoneInches(width, height, dpr), refreshHz: measured, hzMeasured: true, system: ios ? `iOS ${ios[1]}.${ios[2]}` : null };
  }
  const code = hints?.model || modelFromUa(ua);
  const listed = code ? ((await fetch(`/api/device?code=${encodeURIComponent(code)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)) as { brand: string; name: string } | null) : null;
  const device: Device | null = listed ? matchDevice(listed.brand, listed.name) : code ? { brand: "", model: code } : null;
  const version = hints?.platformVersion?.split(".")[0] || (code && !hints ? /Android (\d+)/.exec(ua)?.[1] : null);
  return {
    ...base, brand: device?.brand || null, model: device?.model ?? null, ramGb: nav.deviceMemory && nav.deviceMemory >= 1 ? nav.deviceMemory : null,
    screenInches: device?.spec?.screenInches ?? null, resolution: device?.spec?.resolution || base.resolution,
    refreshHz: device?.spec?.refreshHz ?? measured, hzMeasured: !device?.spec?.refreshHz, system: version ? `Android ${version}` : null,
  };
}
