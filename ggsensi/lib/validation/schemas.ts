import { z } from "zod";
import { WEAPON_IDS } from "@/data/weapons";

// The production CSP forbids eval, so skip zod's attempt to compile parsers with it.
z.config({ jitless: true });

export const SCALE_MIN = 0;
export const SCALE_MAX = 200;
export const COMPONENTS = ["general", "redDot", "scope2x", "scope4x", "sniper", "freeLook"] as const;
export type Component = (typeof COMPONENTS)[number];
export const componentSchema = z.enum(COMPONENTS);

export const sensitivity = z.number().int().min(SCALE_MIN).max(SCALE_MAX);
export const valuesSchema = z.object({
  general: sensitivity, redDot: sensitivity, scope2x: sensitivity, scope4x: sensitivity, sniper: sensitivity, freeLook: sensitivity,
});
export type Values = z.infer<typeof valuesSchema>;
export const weaponIdSchema = z.enum(WEAPON_IDS as [string, ...string[]]);

const short = z.string().trim().max(60);
export const OPTIONS = {
  platform: ["android", "iphone", "emulator"],
  game: ["ff", "ffmax"],
  emulatorName: ["bluestacks", "msi", "ldplayer", "gameloop", "other"],
  stability: ["stable", "drops", "stutter", "heat", "delay"],
  film: ["none", "glass", "hydrogel", "matte", "unknown"],
  dpiMode: ["default", "custom", "unknown"],
  level: ["beginner", "intermediate", "advanced", "competitive"],
  hand: ["right", "left"],
  style: ["rusher", "support", "sniper", "balanced"],
  mode: ["cs", "br", "x1", "training", "all"],
  distance: ["short", "mid", "long", "varied"],
  drag: ["straight", "diagonal", "j", "short", "long", "unknown"],
  preference: ["low", "medium", "high", "veryHigh", "auto"],
  goal: ["shortDrag", "longDrag", "precision", "control", "balance", "oneTap", "auto"],
  precision: ["default", "precise", "full", "unknown"],
  aim: ["hip", "ads", "mixed"],
  shots: ["single", "burst", "mixed"],
} as const;
const opt = <K extends keyof typeof OPTIONS>(k: K) => z.enum(OPTIONS[k]);

export const deviceSchema = z.object({
  brand: short.default(""),
  model: short.default(""),
  screenInches: z.number().min(3).max(15).nullable().default(null),
  resolution: z.string().trim().regex(/^(\d{3,4}x\d{3,4})?$/).default(""),
  ramGb: z.number().min(1).max(32).nullable().default(null),
  refreshHz: z.number().min(30).max(240).nullable().default(null),
  fps: z.number().min(15).max(240).nullable().default(null),
  touchHz: z.number().min(30).max(2000).nullable().default(null),
  stability: z.array(opt("stability")).max(5).default([]),
  dpiMode: opt("dpiMode").default("unknown"),
  /** Android "smallest width" in dp, as shown by developer options. */
  smallestWidth: z.number().int().min(200).max(1200).nullable().default(null),
  film: opt("film").default("unknown"),
  fingerSleeve: z.boolean().default(false),
});
export const emulatorSchema = z.object({
  name: opt("emulatorName").default("bluestacks"),
  mouseDpi: z.number().int().min(100).max(32000).nullable().default(null),
  sensX: z.number().min(0.01).max(100).nullable().default(null),
  sensY: z.number().min(0.01).max(100).nullable().default(null),
  monitorHz: z.number().min(30).max(600).nullable().default(null),
  acceleration: z.boolean().nullable().default(null),
  mousepadCm: z.number().min(5).max(200).nullable().default(null),
});
export const weaponChoiceSchema = z.object({
  id: weaponIdSchema,
  importance: z.number().int().min(1).max(5).default(3),
  /** null = use the category default */
  scope: componentSchema.exclude(["freeLook"]).nullable().default(null),
});
export type WeaponChoice = z.infer<typeof weaponChoiceSchema>;

export const inputSchema = z
  .object({
    platform: opt("platform"),
    game: opt("game").default("ff"),
    device: deviceSchema.prefault({}),
    emulator: emulatorSchema.nullable().default(null),
    player: z.object({
      level: opt("level").default("intermediate"),
      fingers: z.number().int().min(2).max(6).default(2),
      hand: opt("hand").default("right"),
      style: opt("style").default("balanced"),
      mode: opt("mode").default("all"),
      distance: opt("distance").default("varied"),
      drag: opt("drag").default("unknown"),
      preference: opt("preference").default("auto"),
      goal: opt("goal").default("balance"),
    }).prefault({}),
    /** null = "I don't know my current sensitivity" */
    current: valuesSchema.nullable().default(null),
    fire: z.object({
      size: z.number().int().min(1).max(100).nullable().default(null),
      precision: opt("precision").default("unknown"),
      aim: opt("aim").default("mixed"),
      shots: opt("shots").default("mixed"),
    }).prefault({}),
    weapons: z.array(weaponChoiceSchema).min(1).max(5),
    priority: weaponIdSchema,
    calcMode: z.enum(["individual", "combined"]).default("combined"),
  })
  .refine((v) => new Set(v.weapons.map((w) => w.id)).size === v.weapons.length, { message: "duplicate_weapon", path: ["weapons"] })
  .refine((v) => v.weapons.some((w) => w.id === v.priority), { message: "priority_not_selected", path: ["priority"] });
export type SensiInput = z.infer<typeof inputSchema>;
export type SensiDraft = z.input<typeof inputSchema>;

export const PROBLEMS = ["undershoot", "neck", "overshoot", "tooFast", "tooSlow", "shaky", "heavy", "light", "burst", "missClose", "missFar", "weaponBad", "scopedBad", "good", "other"] as const;
export type Problem = (typeof PROBLEMS)[number];
export const issueSchema = z.object({
  weapon: weaponIdSchema.nullable(),
  component: componentSchema.nullable(),
  problem: z.enum(PROBLEMS),
});
export type Issue = z.infer<typeof issueSchema>;

export const adjustmentSchema = z.object({
  weapon: weaponIdSchema.nullable(),
  component: componentSchema,
  delta: z.number().int().min(-8).max(8),
  origin: z.enum(["feedback", "session"]),
});
export type Adjustment = z.infer<typeof adjustmentSchema>;

export const sessionSchema = z
  .object({
    weapon: weaponIdSchema,
    component: componentSchema.exclude(["freeLook"]),
    distance: z.enum(["short", "mid", "long"]),
    attempts: z.union([z.literal(10), z.literal(20), z.literal(30)]),
    below: z.number().int().min(0),
    head: z.number().int().min(0),
    above: z.number().int().min(0),
    lateral: z.number().int().min(0),
    invalid: z.number().int().min(0),
    /** Value of the tested slider while the session was played. */
    value: sensitivity,
  })
  .refine((s) => s.below + s.head + s.above + s.lateral + s.invalid === s.attempts, { message: "sum_mismatch", path: ["attempts"] });
export type Session = z.infer<typeof sessionSchema>;

export const baseSourceSchema = z.enum(["current", "history", "heuristic", "manual"]);
export type BaseSource = z.infer<typeof baseSourceSchema>;
/** Everything the engine needs to reproduce a result. */
export const stateSchema = z.object({
  input: inputSchema,
  base: valuesSchema,
  sources: z.record(componentSchema, baseSourceSchema),
  adjustments: z.array(adjustmentSchema.extend({ delta: z.number().int().min(-200).max(200) })).max(200),
  sessions: z.array(sessionSchema).max(100),
  validated: z.boolean().default(false),
});
export type EngineState = z.infer<typeof stateSchema>;

export const hudElementSchema = z.object({
  id: z.enum(["fire", "stick", "jump", "crouch", "prone", "scope", "gloo", "swap", "reload"]),
  x: z.number().min(0).max(1), y: z.number().min(0).max(1),
  size: z.number().min(4).max(30), opacity: z.number().min(0.1).max(1),
});
export type HudElement = z.infer<typeof hudElementSchema>;

export const configSchema = z.object({
  id: z.uuid(),
  parentId: z.uuid().nullable(),
  name: z.string().trim().min(1).max(60),
  createdAt: z.iso.datetime(),
  algorithm: z.string().max(20),
  state: stateSchema,
  values: valuesSchema,
  previous: valuesSchema.nullable(),
  hud: z.array(hudElementSchema).max(9).nullable().default(null),
  feedback: z.array(z.string().max(500)).max(50).default([]),
  rating: z.number().int().min(1).max(5).nullable().default(null),
  favorite: z.boolean().default(false),
});
export type SavedConfig = z.infer<typeof configSchema>;
export const exportSchema = z.object({ app: z.literal("ggsensi"), version: z.literal(1), configs: z.array(configSchema).max(500) });

/** The only fields a public share may carry. */
export const shareSchema = z.object({
  v: z.literal(1),
  values: valuesSchema,
  weapons: z.array(weaponIdSchema).max(5),
  device: short,
  nick: z.string().trim().max(24).default(""),
  fire: z.number().int().min(1).max(100).nullable(),
});
export type SharePayload = z.infer<typeof shareSchema>;
