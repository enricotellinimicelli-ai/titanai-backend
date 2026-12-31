import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/locales/en";
import es from "@/locales/es";
import pt from "@/locales/pt-BR";
import { OPTIONS, PROBLEMS } from "@/lib/validation/schemas";

const source = globSync(["app/**/*.tsx", "components/**/*.tsx", "lib/**/*.ts"]).map((f) => readFileSync(f, "utf8")).join("\n");
describe("dictionaries", () => {
  it("share keys and placeholders", () => {
    const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
    for (const d of [en, es]) {
      expect(Object.keys(d).sort()).toEqual(Object.keys(pt).sort());
      for (const [k, v] of Object.entries(pt)) expect(holes((d as Record<string, string>)[k]!), k).toEqual(holes(v));
    }
  });
  it("cover every option, problem and engine message", () => {
    const has = (k: string) => expect(pt, k).toHaveProperty([k]);
    for (const [g, vs] of Object.entries(OPTIONS)) for (const v of vs) has(`opt.${g}.${v}`);
    for (const p of PROBLEMS) has(`prob.${p}`);
    for (const m of source.matchAll(/key: "([\w.]+)"/g)) has(m[1]!);
    for (const m of source.matchAll(/end\("\w+", "(\w+)"/g)) has(`cal.${m[1]}`);
    for (const m of source.matchAll(/notice\("(\w+)"/g)) has(`plan.${m[1]}`);
    for (const p of ["burst", "missClose", "missFar", "weaponBad", "scopedBad", "other"]) has(`plan.need.${p}`);
  });
  it("cover every GrokError code", () => {
    const codes = /export type GrokErrorCode =([\s\S]*?);/.exec(source)![1]!.matchAll(/"(\w+)"/g);
    for (const c of codes) expect(pt).toHaveProperty([`ai.err.${c[1]}`]);
  });
});
