import type { HudElement, SensiInput } from "@/lib/validation/schemas";
import type { Message } from "./sensitivityEngine";

/** Starting size (%) when the player does not know theirs. Heuristic mid-scale value. */
export const DEFAULT_FIRE_SIZE = 50;
export interface HudAdvice { elements: HudElement[]; fireSize: number; opacity: number; dragRoom: number; notes: Message[] }

/** Proportional (0..1) landscape layout. Ergonomic starting points, not tested optima. */
export function recommendHud(input: SensiInput): HudAdvice {
  const { hand, fingers, drag } = input.player;
  const notes: Message[] = [];
  // A long drag needs free screen above the button, so it starts lower.
  const fireY = drag === "long" ? 0.76 : drag === "short" ? 0.62 : 0.68;
  const claw = fingers >= 3;
  const el = (id: HudElement["id"], x: number, y: number, size: number, opacity = 0.7): HudElement => ({ id, x: hand === "left" ? 1 - x : x, y, size, opacity });
  const elements = [
    el("fire", 0.8, fireY, 13, 0.6),
    el("stick", 0.16, 0.7, 18, 0.5),
    el("jump", 0.94, claw ? 0.52 : 0.6, 8),
    el("crouch", 0.93, 0.8, 8),
    el("prone", 0.83, 0.93, 7),
    claw ? el("scope", 0.9, 0.2, 9) : el("scope", 0.94, 0.4, 8),
    fingers >= 4 ? el("gloo", 0.1, 0.2, 9) : el("gloo", 0.66, 0.85, 9),
    el("swap", 0.55, 0.92, 8),
    el("reload", 0.7, 0.95, 6),
  ];
  notes.push({ key: `hudn.drag.${drag === "long" || drag === "short" ? drag : "other"}` }, { key: claw ? "hudn.claw" : "hudn.thumbs" });
  if (input.fire.size === null) notes.push({ key: "hudn.sizeDefault", params: { size: DEFAULT_FIRE_SIZE } });
  else notes.push({ key: "hudn.sizeKept", params: { size: input.fire.size } });
  const inches = input.device.screenInches;
  if (inches !== null && inches >= 7.5) notes.push({ key: "hudn.bigScreen" });
  return { elements, fireSize: input.fire.size ?? DEFAULT_FIRE_SIZE, opacity: 60, dragRoom: Math.round(fireY * 100), notes };
}
