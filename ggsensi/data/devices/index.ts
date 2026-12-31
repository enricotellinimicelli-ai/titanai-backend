export interface DeviceSpec {
  screenInches: number;
  resolution: string;
  refreshHz: number | null;
  source: string;
}
/** Only models whose specs were checked have `spec`; the others are names for search. */
export interface Device { brand: string; model: string; spec?: DeviceSpec }

const names: Record<string, string> = {
  Samsung: "Galaxy A05|Galaxy A05s|Galaxy A06|Galaxy A14|Galaxy A15|Galaxy A16|Galaxy A24|Galaxy A25|Galaxy A34|Galaxy A35|Galaxy A54|Galaxy A55|Galaxy A56|Galaxy M14|Galaxy M34|Galaxy M55|Galaxy S20 FE|Galaxy S21|Galaxy S22|Galaxy S23|Galaxy S23 FE|Galaxy S24|Galaxy S24 Ultra|Galaxy S25",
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
/** Brand, names (Google Play lists some with "5G"), inches, resolution, Hz, source. Blank = the source did not say. */
const sheet: [string, string, number, string, number | null, string][] = [
  ["Motorola", "Moto G55 5G", 6.49, "2400x1080", 120, "https://www.gsmarena.com/motorola_moto_g55-13278.php"],
  ["Samsung", "Galaxy A05", 6.7, "1600x720", null, "https://www.samsung.com/my/smartphones/galaxy-a/galaxy-a05-black-128gb-sm-a055fzkhxme/"],
  ["Samsung", "Galaxy A05s", 6.7, "", null, "https://www.samsung.com/my/business/smartphones/galaxy-a/galaxy-a05s-black-128gb-sm-a057fzkhxme"],
  ["Samsung", "Galaxy A24", 6.5, "2340x1080", null, "https://www.samsung.com/ph/business/smartphones/galaxy-a/galaxy-a24-black-128gb-sm-a245fzkwphl"],
  ["Samsung", "Galaxy A25|Galaxy A25 5G", 6.5, "", null, "https://www.samsung.com/us/support/answer/ANS10000749"],
  ["Samsung", "Galaxy A35|Galaxy A35 5G", 6.6, "", null, "https://www.samsung.com/us/support/answer/ANS10000749"],
  ["Samsung", "Galaxy A55|Galaxy A55 5G", 6.6, "", null, "https://www.samsung.com/za/mobile-phone-buying-guide/samsung-galaxy-a55-vs-a56/"],
  ["Samsung", "Galaxy A56|Galaxy A56 5G", 6.7, "2340x1080", 120, "https://www.dxomark.com/samsung-galaxy-a56-display-test/"],
  ["Samsung", "Galaxy S20 FE|Galaxy S20 FE 5G", 6.5, "2400x1080", null, "https://www.phonearena.com/phones/compare/Samsung-Galaxy-S20-FE,Samsung-Galaxy-S25/phones/11474,12340"],
  ["Samsung", "Galaxy S21 FE 5G", 6.4, "2340x1080", null, "https://www.phonearena.com/phones/compare/Samsung-Galaxy-S21-FE,Samsung-Galaxy-S25/phones/11702,12340"],
  ["Samsung", "Galaxy S23 FE", 6.4, "2340x1080", null, "https://www.devicespecifications.com/en/model-display/822c613b"],
  ["Samsung", "Galaxy S24", 6.2, "2340x1080", null, "https://www.devicespecifications.com/en/model-display/822c613b"],
  ["Samsung", "Galaxy S24 FE", 6.7, "2340x1080", null, "https://www.devicespecifications.com/en/model-display/822c613b"],
  ["Samsung", "Galaxy S24+", 6.7, "", null, "https://www.devicespecifications.com/en/model-display/822c613b"],
  ["Samsung", "Galaxy S23 Ultra", 6.8, "", null, "https://mobileklinik.ca/blog/samsung-galaxy-s-series-evolution/"],
  ["Samsung", "Galaxy S25", 6.2, "2340x1080", null, "https://www.phonearena.com/phones/compare/Samsung-Galaxy-S20-FE,Samsung-Galaxy-S25/phones/11474,12340"],
  ["Samsung", "Galaxy S25 Ultra", 6.9, "", null, "https://www.phonearena.com/phones/compare/Samsung-Galaxy-S20-FE,Samsung-Galaxy-S25-Ultra/phones/11474,12343"],
  ["Samsung", "Galaxy S25 FE", 6.7, "2340x1080", null, "https://www.phonearena.com/phones/compare/Samsung-Galaxy-S20-FE,Samsung-Galaxy-S25-FE/phones/11474,12788"],
  ["Motorola", "Moto G24", 6.56, "1612x720", null, "https://nanoreview.net/en/phone/motorola-moto-g24"],
  ["Motorola", "Moto G04s", 6.56, "", null, "https://www.kimovil.com/en/motorola-moto-g04s/screen"],
  ["Motorola", "Moto G84 5G", 6.5, "2400x1080", null, "https://m.gsmarena.com/motorola_moto_g84-12526.php"],
  ["Motorola", "Moto G85 5G", 6.67, "2400x1080", null, "https://m.gsmarena.com/motorola_moto_g85-13144.php"],
  ["Redmi", "12C", 6.71, "", null, "https://mi.com/ph/product/redmi-12c"],
  ["Redmi", "13C", 6.74, "1600x720", 90, "https://www.mi.com/global/redmi-13c/specs/"],
  ["Redmi", "Note 14", 6.67, "2400x1080", 120, "https://www.mi.com/global/redmi-note-14/specs"],
  ["POCO", "C65", 6.74, "1600x720", 90, "https://www.mi.com/global/poco-c65/specs/"],
  ["Realme", "C51", 6.74, "1600x720", null, "https://www.devicespecifications.com/en/model-display/134152ee"],
  ["Realme", "C53", 6.74, "1600x720", null, "https://www.devicespecifications.com/en/model-display/134152ee"],
  ["Tecno", "Spark 20", 6.56, "1612x720", null, "https://www.devicespecifications.com/en/model-display/30655c44"],
  ["Infinix", "GT 20 Pro", 6.78, "", null, "https://www.91mobiles.com/compare/Infinix/GT+20+Pro+5G/vs/Infinix/GT+30.html"],
];
const specs = new Map(sheet.flatMap(([brand, models, screenInches, resolution, refreshHz, source]) =>
  models.split("|").map((m): [string, DeviceSpec] => [`${brand} ${m}`.toLowerCase(), { screenInches, resolution, refreshHz, source }])));
export const specOf = (brand: string, model: string) => specs.get(`${brand} ${model}`.toLowerCase());
export const DEVICES: Device[] = Object.entries(names).flatMap(([brand, models]) =>
  models.split("|").map((model) => {
    const spec = specOf(brand, model);
    return spec ? { brand, model, spec } : { brand, model };
  }),
);
export function searchDevices(platform: "android" | "iphone", query: string, limit = 8): Device[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return DEVICES.filter((d) => (d.brand === "Apple") === (platform === "iphone"))
    .filter((d) => words.every((w) => `${d.brand} ${d.model}`.toLowerCase().includes(w)))
    .slice(0, limit);
}
