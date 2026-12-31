import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/device/route";
import { inchesFromCard, iphoneInches, matchDevice, modelFromUa, rateFrom } from "@/lib/device/detect";

describe("device detection", () => {
  it("names a phone from its model code", async () => {
    const ask = async (c: string) => (await GET(new Request(`http://x/api/device?code=${encodeURIComponent(c)}`))).json();
    expect(await ask("SM-A546E")).toEqual({ brand: "Samsung", name: "Galaxy A54 5G" });
    expect(await ask("RMX3830")).toEqual({ brand: "Realme", name: "realme C51" });
    expect(await ask("constructor")).toBeNull();
  });
  it("uses checked specs only for the exact model", () => {
    expect(matchDevice("Motorola", "moto g55 5G").spec?.screenInches).toBe(6.49);
    expect(matchDevice("Redmi", "Redmi Note 13 Pro 5G")).toMatchObject({ brand: "Redmi", model: "Note 13 Pro 5G" });
    expect(matchDevice("Samsung", "Galaxy A35 5G").spec?.screenInches).toBe(6.6);
    expect(matchDevice("Realme", "realme C51").spec?.screenInches).toBe(6.74);
    expect(matchDevice("Redmi", "Redmi Note 13 5G").spec).toBeUndefined();
    expect(matchDevice("Motorola", "moto g56 5G").spec).toBeUndefined();
  });
  it("reads the model from full user agents and ignores the frozen one", () => {
    expect(modelFromUa("Mozilla/5.0 (Linux; Android 14; moto g55 5G Build/U3UT; wv) AppleWebKit")).toBe("moto g55 5G");
    expect(modelFromUa("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit")).toBeNull();
    expect(modelFromUa("Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko")).toBeNull();
  });
  it("snaps frame times to real refresh rates", () => {
    expect(rateFrom(Array(40).fill(8.33))).toBe(120);
    expect(rateFrom(Array(40).fill(16.7))).toBe(60);
    expect(rateFrom(Array(40).fill(25))).toBeNull();
  });
  it("measures the diagonal with a bank card", () => {
    // Moto G55: 1080 px at 405 ppi. At dpr 2.625 the card's short side is 53.98 mm = 860.7 px = 327.9 CSS px.
    expect(inchesFromCard(327.9, 411.4, 914.3)).toBeCloseTo(6.5, 1);
    expect(iphoneInches(402, 874, 3)).toBe(6.3);
    expect(iphoneInches(375, 812, 3)).toBeNull();
  });
});
