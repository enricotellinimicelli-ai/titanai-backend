// Renders the PNG icons from public/icons/icon.svg. Run: npm run icons
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const svg = readFileSync("public/icons/icon.svg", "utf8");
const b = await chromium.launch();
for (const [name, size, pad] of [["icon-192", 192, 0], ["icon-512", 512, 0], ["maskable-512", 512, 0.12]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0;background:#07060b"><div style="padding:${pad * size}px"><style>svg{display:block;width:100%;height:auto}</style>${svg}</div>`);
  writeFileSync(`public/icons/${name}.png`, await p.screenshot());
}
await b.close();
