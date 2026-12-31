export interface DeviceSpec {
  screenInches: number;
  resolution: string;
  refreshHz: number;
  source: string;
}
/** Only models whose specs were checked have `spec`; the others are names for search. */
export interface Device { brand: string; model: string; spec?: DeviceSpec }

const names: Record<string, string> = {
  Samsung: "Galaxy A05|Galaxy A05s|Galaxy A06|Galaxy A14|Galaxy A15|Galaxy A16|Galaxy A24|Galaxy A25|Galaxy A34|Galaxy A35|Galaxy A54|Galaxy A55|Galaxy M14|Galaxy M34|Galaxy M55|Galaxy S20 FE|Galaxy S21|Galaxy S22|Galaxy S23|Galaxy S23 FE|Galaxy S24|Galaxy S24 Ultra|Galaxy S25",
  Motorola: "Moto G04|Moto G14|Moto G24|Moto G34 5G|Moto G35 5G|Moto G54 5G|Moto G55 5G|Moto G75 5G|Moto G84 5G|Moto G85 5G|Moto E22|Edge 40|Edge 40 Neo|Edge 50 Fusion|Edge 50 Pro",
  Xiaomi: "Mi 11 Lite|11T|12 Lite|12T|13 Lite|13T|14T",
  Redmi: "9A|10A|12C|13C|A3|Note 11|Note 12|Note 12S|Note 13|Note 13 5G|Note 13 Pro 5G|Note 14",
  POCO: "C65|M5|M6 Pro|X5 Pro 5G|X6 5G|X6 Pro 5G|F5|F6",
  Realme: "C30|C51|C53|C55|C67|11|12 Pro+|GT Neo 3",
  ASUS: "ROG Phone 6|ROG Phone 7|ROG Phone 8|Zenfone 9|Zenfone 10",
  Infinix: "Hot 30|Hot 40 Pro|Note 30 5G|Note 40|GT 10 Pro|GT 20 Pro",
  Tecno: "Spark 10|Spark 20 Pro|Pova 5|Pova 6 Pro 5G",
  OnePlus: "Nord CE 3 Lite|Nord 3|11|12",
  OPPO: "A17|A38|A58|A78|Reno 10|Reno 11",
  Vivo: "Y16|Y22s|Y36|V29",
  Huawei: "P30 Lite|P30 Pro|Nova 9|Nova 11",
  Honor: "X6a|X7b|X8b|Magic6 Lite",
  Nokia: "C32|G21|G42 5G",
  Google: "Pixel 6a|Pixel 7|Pixel 7a|Pixel 8|Pixel 9",
  Lenovo: "Legion Duel|Legion Phone Duel 2|K14 Plus",
  Apple: "iPhone 8|iPhone 8 Plus|iPhone X|iPhone XR|iPhone XS|iPhone XS Max|iPhone SE (2020)|iPhone SE (2022)|iPhone 11|iPhone 11 Pro|iPhone 11 Pro Max|iPhone 12 mini|iPhone 12|iPhone 12 Pro|iPhone 12 Pro Max|iPhone 13 mini|iPhone 13|iPhone 13 Pro|iPhone 13 Pro Max|iPhone 14|iPhone 14 Plus|iPhone 14 Pro|iPhone 14 Pro Max|iPhone 15|iPhone 15 Plus|iPhone 15 Pro|iPhone 15 Pro Max|iPhone 16|iPhone 16 Plus|iPhone 16 Pro|iPhone 16 Pro Max|iPhone 17|iPhone 17 Pro|iPhone 17 Pro Max",
};
const specs: Record<string, DeviceSpec> = {
  "Motorola Moto G55 5G": {
    screenInches: 6.49, resolution: "2400x1080", refreshHz: 120,
    source: "https://www.gsmarena.com/motorola_moto_g55-13278.php",
  },
};
export const DEVICES: Device[] = Object.entries(names).flatMap(([brand, models]) =>
  models.split("|").map((model) => {
    const spec = specs[`${brand} ${model}`];
    return spec ? { brand, model, spec } : { brand, model };
  }),
);
export function searchDevices(platform: "android" | "iphone", query: string, limit = 8): Device[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return DEVICES.filter((d) => (d.brand === "Apple") === (platform === "iphone"))
    .filter((d) => words.every((w) => `${d.brand} ${d.model}`.toLowerCase().includes(w)))
    .slice(0, limit);
}
