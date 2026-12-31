/** Daily limits renew at midnight in Brasília (UTC−3, no daylight saving). */
const OFFSET_MS = 3 * 3600_000;
const DAY_MS = 86_400_000;
export const dayKey = (now = Date.now()) => new Date(now - OFFSET_MS).toISOString().slice(0, 10);
export const monthKey = (now = Date.now()) => dayKey(now).slice(0, 7);
export const nextReset = (now = Date.now()) => new Date(Math.floor((now - OFFSET_MS) / DAY_MS + 1) * DAY_MS + OFFSET_MS);
