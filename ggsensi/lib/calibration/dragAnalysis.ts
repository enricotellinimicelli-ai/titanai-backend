/** Drag test maths. Coordinates are fractions of the test area height, so screens compare. */
export interface Point { x: number; y: number; t: number }
export interface DragMetrics {
  distance: number; duration: number; avgSpeed: number; maxSpeed: number;
  /** End point relative to the target: +x right, +y past the target. */
  dx: number; dy: number; path: Point[];
}
export function measureDrag(path: Point[], target: { x: number; y: number }): DragMetrics | null {
  const a = path[0], b = path.at(-1);
  if (!a || !b || path.length < 3 || b.t <= a.t) return null;
  let distance = 0, maxSpeed = 0;
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1]!, q = path[i]!, d = Math.hypot(q.x - p.x, q.y - p.y);
    distance += d;
    if (q.t > p.t) maxSpeed = Math.max(maxSpeed, (d / (q.t - p.t)) * 1000);
  }
  if (distance < 0.03) return null;
  const duration = b.t - a.t;
  return { distance, duration, avgSpeed: (distance / duration) * 1000, maxSpeed, dx: b.x - target.x, dy: target.y - b.y, path };
}
export function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
/** Median absolute deviation: one wild swipe barely moves it. */
export const mad = (xs: number[]) => { const m = median(xs); return median(xs.map((x) => Math.abs(x - m))); };

export interface DragSummary {
  length: "short" | "mid" | "long"; consistent: boolean;
  lateral: "left" | "right" | null; vertical: "over" | "under" | null;
  distance: number; speed: number; duration: number; spread: number;
}
export function summarizeDrags(ms: DragMetrics[]): DragSummary | null {
  if (ms.length < 3) return null;
  const distance = median(ms.map((m) => m.distance)), dx = median(ms.map((m) => m.dx)), dy = median(ms.map((m) => m.dy));
  const spread = Math.hypot(mad(ms.map((m) => m.dx)), mad(ms.map((m) => m.dy)));
  return {
    length: distance < 0.35 ? "short" : distance < 0.6 ? "mid" : "long", consistent: spread < 0.05,
    lateral: Math.abs(dx) < 0.03 ? null : dx > 0 ? "right" : "left", vertical: Math.abs(dy) < 0.03 ? null : dy > 0 ? "over" : "under",
    distance, speed: median(ms.map((m) => m.avgSpeed)), duration: median(ms.map((m) => m.duration)), spread,
  };
}
