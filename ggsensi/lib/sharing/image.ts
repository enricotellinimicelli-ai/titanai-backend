"use client";
import QRCode from "qrcode";
import { getWeapon } from "@/data/weapons";
import { COMPONENTS, type SharePayload } from "@/lib/validation/schemas";
import { LOGO_PATHS } from "@/components/Logo";

/** Draws the share card locally; nothing is uploaded. */
export async function renderCard(p: SharePayload, format: "story" | "square", td: (k: string) => string, date: string, link: string | null): Promise<Blob> {
  await document.fonts.ready;
  const W = 1080, H = format === "story" ? 1920 : 1080, tall = format === "story";
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#07060b"; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W, 0, 0, W, 0, W * 1.1);
  glow.addColorStop(0, "rgba(124,58,237,.55)"); glow.addColorStop(1, "transparent");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(168,85,247,.09)";
  for (let i = 0; i < Math.max(W, H); i += 60) { g.strokeRect(i, -1, 0.1, H + 2); g.strokeRect(-1, i, W + 2, 0.1); }
  const pad = 80;
  let y = tall ? 150 : 64;
  g.save(); g.translate(pad, y); g.scale(1.5, 1.5); g.fillStyle = "#c084fc";
  for (const d of LOGO_PATHS) g.fill(new Path2D(d), "evenodd");
  g.restore();
  const font = (w: number, s: number, f = "Space Grotesk Variable") => { g.font = `${w} ${s}px "${f}", sans-serif`; };
  g.textBaseline = "middle"; g.fillStyle = "#fafafa"; font(700, 62); g.fillText("GGSENSI", pad + 120, y + 48);
  y += tall ? 190 : 136;
  const line = (text: string, size: number, color: string, weight = 500) => {
    font(weight, size); g.fillStyle = color;
    while (g.measureText(text).width > W - pad * 2 && size > 18) font(weight, --size);
    g.fillText(text, pad, y); y += size * 1.45;
  };
  if (p.nick) line(p.nick, 46, "#ddd6fe", 700);
  if (p.device) line(p.device, 34, "#a1a1b5");
  line(p.weapons.map((w) => getWeapon(w).name).join("  ·  "), 34, "#c084fc", 600);
  y += tall ? 50 : 6;
  const rowH = tall ? 168 : 92;
  for (const c of COMPONENTS) {
    font(600, tall ? 38 : 32); g.fillStyle = "#ddd6fe"; g.fillText(td(`comp.${c}`), pad, y + 20);
    font(700, tall ? 72 : 48, "JetBrains Mono Variable"); g.fillStyle = "#fff"; g.textAlign = "right"; g.fillText(String(p.values[c]), W - pad, y + 18); g.textAlign = "left";
    const by = y + (tall ? 74 : 52);
    g.fillStyle = "#2a2340"; g.fillRect(pad, by, W - pad * 2, 8);
    g.fillStyle = "#a855f7"; g.fillRect(pad, by, ((W - pad * 2) * p.values[c]) / 200, 8);
    y += rowH;
  }
  const qr = tall ? 230 : 130, fy = H - (tall ? 150 : 50);
  if (link) {
    const q = document.createElement("canvas");
    try { await QRCode.toCanvas(q, link, { width: qr, margin: 2, errorCorrectionLevel: "L" }); g.drawImage(q, W - pad - qr, fy - qr, qr, qr); } catch { /* link too long for a QR code */ }
  }
  y = fy - 50; line(date, 30, "#a1a1b5");
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/png"));
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
