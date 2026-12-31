// Rebuilds lib/device/models.json from Google Play's list of supported devices.
// Usage: node scripts/update-devices.mjs [path-to-csv]
import { readFileSync, writeFileSync } from "node:fs";
const URL_ = "https://storage.googleapis.com/play_public/supported_devices.csv";
const BRANDS = "Samsung Motorola Xiaomi Redmi POCO realme Asus Infinix Tecno OnePlus Oppo Vivo Huawei Honor Nokia Google Lenovo TCL ZTE itel Positivo Multilaser LGE Sony nubia Nothing Philco".split(" ");
const canon = new Map(BRANDS.map((b) => [b.toLowerCase(), { Asus: "ASUS", Oppo: "OPPO", realme: "Realme", LGE: "LG" }[b] ?? b]));
const buf = process.argv[2] ? readFileSync(process.argv[2]) : Buffer.from(await (await fetch(URL_)).arrayBuffer());
const parse = (line) => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"').trim());
const out = {};
for (const line of buf.toString("utf16le").replace(/^\uFEFF/, "").split(/\r?\n/).slice(1)) {
  const [retail, name, , code] = parse(line);
  const brand = canon.get((retail ?? "").toLowerCase());
  if (!brand || !name || !code || /[^\x20-\x7e]/.test(name + code) || name.length > 40 || code.length > 40) continue;
  const key = code.toLowerCase();
  // Realme phones are listed under Oppo too; the specific brand wins.
  if (!out[key] || out[key][0] === "OPPO") out[key] = [brand, name];
}
writeFileSync(new URL("../lib/device/models.json", import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, "models");
