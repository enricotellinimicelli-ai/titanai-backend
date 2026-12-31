"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, MonitorSmartphone, Smartphone, TabletSmartphone } from "lucide-react";
import { compute, createState, primaryComponent } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { getQuota, takeGeneration, type Quota } from "@/lib/generation";
import { saveVersion, useConfigs } from "@/lib/storage/configs";
import { useCell, useMounted } from "@/lib/storage/local";
import { draftCell, recentWeapons } from "@/lib/storage/settings";
import { searchDevices } from "@/data/devices";
import { getWeapon } from "@/data/weapons";
import { COMPONENTS, OPTIONS, inputSchema, valuesSchema, weaponChoiceSchema, type SensiDraft } from "@/lib/validation/schemas";
import { DeviceDetect } from "@/components/DeviceDetect";
import { DragArt, Radar } from "@/components/art";
import { Card, Choice, Multi, Notice, NumberField, PageTitle, SliderField, TextField } from "@/components/ui";
import { WeaponPicker } from "./WeaponPicker";

const STEPS = ["platform", "device", "tech", "player", "current", "weapons", "review"] as const;
const PHASES = ["validate", "profile", "weapons", "calc", "calibration", "check", "prepare"] as const;
const START = { general: 100, redDot: 100, scope2x: 100, scope4x: 100, sniper: 100, freeLook: 100 };

function detect(): "android" | "iphone" | null {
  const ua = navigator.userAgent;
  return /android/i.test(ua) ? "android" : /iphone|ipod/i.test(ua) ? "iphone" : null;
}
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

export function Generator() {
  const { t, td, locale } = useT();
  const router = useRouter();
  const mounted = useMounted();
  const { step, data } = useCell(draftCell);
  const configs = useConfigs();
  const [quota, setQuota] = useState<Quota | null>(null);
  const [phase, setPhase] = useState<number | null>(null);
  const [error, setError] = useState<"invalid" | "limit" | "failed" | null>(null);
  const [query, setQuery] = useState("");
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { void getQuota().then(setQuota); }, []);

  const set = (p: Partial<SensiDraft>) => draftCell.set({ step, data: { ...data, ...p } });
  const go = (n: number) => { setError(null); draftCell.set({ step: n, data }); top.current?.scrollIntoView({ block: "start" }); };
  const device = data.device ?? {}, player = data.player ?? {}, fire = data.fire ?? {}, emu = data.emulator ?? {};
  const setDevice = (p: object) => set({ device: { ...device, ...p } });
  const setPlayer = (p: object) => set({ player: { ...player, ...p } });
  const setFire = (p: object) => set({ fire: { ...fire, ...p } });
  const setEmu = (p: object) => set({ emulator: { ...emu, ...p } });
  const opt = (g: string) => (v: string | number) => td(`opt.${g}.${v}`);
  const err = (min: number, max: number) => t("form.range", { min, max });

  const parsed = inputSchema.safeParse({ ...data, emulator: data.platform === "emulator" ? emu : null });
  const badPaths = parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0]));
  const stepOk = [
    Boolean(data.platform), !badPaths.includes("device"), !badPaths.includes("device") && !badPaths.includes("emulator"), !badPaths.includes("player"),
    !badPaths.includes("current") && !badPaths.includes("fire"), Boolean(data.weapons?.length) && !badPaths.includes("weapons") && !badPaths.includes("priority"), parsed.success,
  ];

  async function generate() {
    if (!parsed.success) { setError("invalid"); return; }
    setError(null);
    try {
      // Each phase is real work; the frame in between only lets the browser paint progress.
      const at = async (i: number) => { setPhase(i); await frame(); };
      await at(0); const input = inputSchema.parse(parsed.data);
      await at(1); const approved = (configs ?? []).find((c) => c.state.validated && c.state.input.platform === input.platform)?.values ?? null;
      await at(2); input.weapons.forEach((w) => getWeapon(w.id));
      await at(3); const state = createState(input, approved);
      await at(4); const result = compute(state);
      await at(5); valuesSchema.parse(result.values);
      const q = await takeGeneration();
      if (!q) { setPhase(null); setError("limit"); setQuota(await getQuota()); return; }
      await at(6);
      const saved = await saveVersion(state, `${getWeapon(input.priority).name} · ${new Date().toLocaleDateString(locale)}`);
      const ids = input.weapons.map((w) => w.id);
      recentWeapons.set([...ids, ...recentWeapons.get().filter((x) => !ids.includes(x))].slice(0, 8));
      draftCell.set({ step: 6, data });
      router.push(`/resultados?id=${saved.id}`);
    } catch { setPhase(null); setError("failed"); }
  }

  if (!mounted) return <PageTitle title={t("gen.title")} sub={t("gen.sub")} />;
  if (phase !== null) {
    const p = Math.round(((phase + 1) / PHASES.length) * 100);
    return <div className="grid min-h-[60dvh] place-items-center text-center"><div><Radar progress={p} /><p role="status" className="mt-8 font-display text-lg">{td(`phase.${PHASES[phase]}`)}</p></div></div>;
  }
  const key = STEPS[step]!;
  const found = data.platform === "android" || data.platform === "iphone" ? searchDevices(data.platform, query) : [];
  const guess = detect();

  return (
    <div ref={top} className="scroll-mt-4">
      <PageTitle title={td(`step.${key}`)} sub={td(`step.${key}.sub`)}>
        <div className="mt-5 flex items-center gap-3">
          <div role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label={t("gen.progress")} className="flex flex-1 gap-1.5">
            {STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 -skew-x-[30deg] ${i <= step ? "bg-electric" : "bg-card"}`} />)}
          </div>
          <span className="num text-sm text-mute">{step + 1}/{STEPS.length}</span>
        </div>
        {quota && step < 6 && <p className="mt-3 text-sm text-mute">{t("quota.left", { n: quota.remaining })}</p>}
      </PageTitle>

      <div key={key} className="animate-rise space-y-6">
        {key === "platform" && <>
          {guess && !data.platform && <Notice>{t("gen.detected", { platform: td(`opt.platform.${guess}`) })}</Notice>}
          <Choice grid label={t("f.platform")} options={OPTIONS.platform} value={data.platform} name={opt("platform")} onChange={(platform) => set({ platform, device: platform === data.platform ? device : {} })}
            visual={(p) => { const I = p === "android" ? Smartphone : p === "iphone" ? TabletSmartphone : MonitorSmartphone; return <I size={34} className="text-glow" aria-hidden />; }} />
          <Choice label={t("f.game")} options={OPTIONS.game} value={data.game ?? "ff"} name={opt("game")} onChange={(game) => set({ game })} />
        </>}

        {key === "device" && (data.platform === "emulator"
          ? <Choice label={t("f.emulatorName")} options={OPTIONS.emulatorName} value={emu.name} name={opt("emulatorName")} onChange={(name) => setEmu({ name })} />
          : <>
            <DeviceDetect platform={data.platform} device={device} onFill={setDevice} />
            <TextField label={t("f.deviceSearch")} value={query} onChange={setQuery} placeholder={data.platform === "iphone" ? "iPhone 13" : "Moto G55"} />
            <div className="grid gap-2 sm:grid-cols-2">
              {found.map((d) => <button key={d.brand + d.model} type="button" className="chip text-left" aria-pressed={device.brand === d.brand && device.model === d.model}
                onClick={() => setDevice({ brand: d.brand, model: d.model, screenInches: d.spec?.screenInches ?? null, resolution: d.spec?.resolution ?? "", refreshHz: d.spec?.refreshHz ?? null })}>
                <b>{d.brand}</b> {d.model}{d.spec && <span className="block text-sm text-mute">{[`${d.spec.screenInches}″`, d.spec.resolution, d.spec.refreshHz && `${d.spec.refreshHz} Hz`].filter(Boolean).join(" · ")}</span>}</button>)}
            </div>
            {!found.length && <p className="text-mute">{t("gen.noDevice")}</p>}
            <Card title={t("gen.manualDevice")}><div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t("f.brand")} value={device.brand ?? ""} onChange={(brand) => setDevice({ brand })} />
              <TextField label={t("f.model")} value={device.model ?? ""} onChange={(model) => setDevice({ model })} />
            </div></Card>
            <Notice>{t("gen.deviceOptional")}</Notice>
          </>)}

        {key === "tech" && <>
          <Notice>{t("gen.techNote")}</Notice>
          {data.platform === "emulator" && <Card title={t("gen.mouse")}><div className="grid gap-4 sm:grid-cols-2">
            <NumberField label={t("f.mouseDpi")} value={emu.mouseDpi} onChange={(mouseDpi) => setEmu({ mouseDpi })} min={100} max={32000} error={err(100, 32000)} />
            <NumberField label={t("f.monitorHz")} unit="Hz" value={emu.monitorHz} onChange={(monitorHz) => setEmu({ monitorHz })} min={30} max={600} error={err(30, 600)} />
            <NumberField decimal label={t("f.sensX")} value={emu.sensX} onChange={(sensX) => setEmu({ sensX })} min={0.01} max={100} error={err(0.01, 100)} />
            <NumberField decimal label={t("f.sensY")} value={emu.sensY} onChange={(sensY) => setEmu({ sensY })} min={0.01} max={100} error={err(0.01, 100)} />
            <NumberField decimal label={t("f.mousepad")} unit="cm" value={emu.mousepadCm} onChange={(mousepadCm) => setEmu({ mousepadCm })} min={5} max={200} error={err(5, 200)} />
          </div><div className="mt-4"><Choice label={t("f.acceleration")} options={["yes", "no", "unknown"] as const} value={emu.acceleration == null ? "unknown" : emu.acceleration ? "yes" : "no"} name={opt("yn")} onChange={(v) => setEmu({ acceleration: v === "unknown" ? null : v === "yes" })} /></div></Card>}
          <Multi label={t("f.stability")} options={OPTIONS.stability} value={device.stability ?? []} name={opt("stability")} onChange={(stability) => setDevice({ stability: stability.at(-1) === "stable" ? ["stable"] : stability.filter((s) => s !== "stable") })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label={t("f.fps")} value={device.fps} onChange={(fps) => setDevice({ fps })} min={15} max={240} error={err(15, 240)} hint={t("form.blank")} />
            <NumberField label={t("f.refreshHz")} unit="Hz" value={device.refreshHz} onChange={(refreshHz) => setDevice({ refreshHz })} min={30} max={240} error={err(30, 240)} hint={t("form.blank")} />
            <NumberField label={t("f.ram")} unit="GB" value={device.ramGb} onChange={(ramGb) => setDevice({ ramGb })} min={1} max={32} error={err(1, 32)} />
            <TextField label={t("f.resolution")} value={device.resolution ?? ""} onChange={(v) => setDevice({ resolution: v.replace(/[×X*]/g, "x").replace(/\s/g, "") })} placeholder="2400x1080" max={9} />
            {data.platform !== "emulator" && <>
              <NumberField decimal label={t("f.screen")} unit="″" value={device.screenInches} onChange={(screenInches) => setDevice({ screenInches })} min={3} max={15} error={err(3, 15)} />
              <NumberField label={t("f.touchHz")} unit="Hz" value={device.touchHz} onChange={(touchHz) => setDevice({ touchHz })} min={30} max={2000} error={err(30, 2000)} />
            </>}
          </div>
          {data.platform === "android" && <>
            <Choice label={t("f.dpiMode")} hint={t("f.dpiMode.hint")} options={OPTIONS.dpiMode} value={device.dpiMode ?? "unknown"} name={opt("dpiMode")} onChange={(dpiMode) => setDevice({ dpiMode })} />
            {device.dpiMode && device.dpiMode !== "unknown" && <NumberField label={t("f.smallestWidth")} unit="dp" value={device.smallestWidth} onChange={(smallestWidth) => setDevice({ smallestWidth })} min={200} max={1200} error={err(200, 1200)} />}
          </>}
          {data.platform !== "emulator" && <>
            <Choice label={t("f.film")} options={OPTIONS.film} value={device.film ?? "unknown"} name={opt("film")} onChange={(film) => setDevice({ film })} />
            <Choice label={t("f.sleeve")} options={["yes", "no"] as const} value={device.fingerSleeve ? "yes" : "no"} name={opt("yn")} onChange={(v) => setDevice({ fingerSleeve: v === "yes" })} />
          </>}
        </>}

        {key === "player" && <>
          <Choice grid label={t("f.drag")} options={OPTIONS.drag} value={player.drag ?? "unknown"} name={opt("drag")} onChange={(drag) => setPlayer({ drag })} visual={(d) => <DragArt kind={d} />} />
          <Choice label={t("f.preference")} options={OPTIONS.preference} value={player.preference ?? "auto"} name={opt("preference")} onChange={(preference) => setPlayer({ preference })} />
          <Choice label={t("f.goal")} options={OPTIONS.goal} value={player.goal ?? "balance"} name={opt("goal")} onChange={(goal) => setPlayer({ goal })} />
          <Choice label={t("f.fingers")} options={[2, 3, 4, 5, 6] as const} value={player.fingers ?? 2} name={(n) => String(n)} onChange={(fingers) => setPlayer({ fingers })} />
          <Choice label={t("f.hand")} options={OPTIONS.hand} value={player.hand ?? "right"} name={opt("hand")} onChange={(hand) => setPlayer({ hand })} />
          <Choice label={t("f.level")} options={OPTIONS.level} value={player.level ?? "intermediate"} name={opt("level")} onChange={(level) => setPlayer({ level })} />
          <Choice label={t("f.style")} options={OPTIONS.style} value={player.style ?? "balanced"} name={opt("style")} onChange={(style) => setPlayer({ style })} />
          <Choice label={t("f.mode")} options={OPTIONS.mode} value={player.mode ?? "all"} name={opt("mode")} onChange={(mode) => setPlayer({ mode })} />
          <Choice label={t("f.distance")} options={OPTIONS.distance} value={player.distance ?? "varied"} name={opt("distance")} onChange={(distance) => setPlayer({ distance })} />
        </>}

        {key === "current" && <>
          <Choice label={t("f.knowCurrent")} hint={t("f.knowCurrent.hint")} options={["yes", "no"] as const} value={data.current ? "yes" : "no"} name={(v) => t(v === "yes" ? "gen.iKnow" : "gen.iDontKnow")} onChange={(v) => set({ current: v === "yes" ? (data.current ?? START) : null })} />
          {data.current && <Card><div className="grid gap-x-8 gap-y-4 md:grid-cols-2">{COMPONENTS.map((c) => <SliderField key={c} label={td(`comp.${c}`)} value={data.current![c]} onChange={(v) => set({ current: { ...data.current!, [c]: v } })} />)}</div></Card>}
          <NumberField label={t("f.fireSize")} unit="%" value={fire.size} onChange={(size) => setFire({ size })} min={1} max={100} error={err(1, 100)} hint={t("form.blank")} />
          <Choice label={t("f.precision")} options={OPTIONS.precision} value={fire.precision ?? "unknown"} name={opt("precision")} onChange={(precision) => setFire({ precision })} />
          <Choice label={t("f.aim")} options={OPTIONS.aim} value={fire.aim ?? "mixed"} name={opt("aim")} onChange={(aim) => setFire({ aim })} />
          <Choice label={t("f.shots")} options={OPTIONS.shots} value={fire.shots ?? "mixed"} name={opt("shots")} onChange={(shots) => setFire({ shots })} />
        </>}

        {key === "weapons" && <WeaponPicker weapons={(data.weapons ?? []).map((w) => weaponChoiceSchema.parse(w))} priority={data.priority ?? null} mode={data.calcMode ?? "combined"}
          onChange={(weapons, priority) => set({ weapons, priority: priority ?? undefined })} onMode={(calcMode) => set({ calcMode })} />}

        {key === "review" && (parsed.success ? <>
          <Card><dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {([["f.platform", td(`opt.platform.${parsed.data.platform}`)], ["f.deviceShort", `${parsed.data.device.brand} ${parsed.data.device.model}`.trim() || t("form.unknown")], ["f.drag", td(`opt.drag.${parsed.data.player.drag}`)], ["f.preference", td(`opt.preference.${parsed.data.player.preference}`)],
              ["f.knowCurrent", t(parsed.data.current ? "gen.iKnow" : "gen.iDontKnow")], ["f.calcMode", td(`opt.calcMode.${parsed.data.calcMode}`)]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-mute">{t(k)}</dt><dd className="font-medium">{v}</dd></div>)}
          </dl>
          <ul className="mt-5 flex flex-wrap gap-2">{parsed.data.weapons.map((w) => <li key={w.id} className="chip">{getWeapon(w.id).name}<span className="text-mute"> · {td(`comp.${primaryComponent(w)}`)}{w.id === parsed.data.priority && ` · ${t("wp.priority")}`}</span></li>)}</ul></Card>
          {quota && <p className="text-mute">{t("quota.left", { n: quota.remaining })} {t("quota.reset", { time: new Date(quota.resetAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) })}</p>}
        </> : <Notice tone="warn"><p>{t("gen.incomplete")}</p>{[...new Set(badPaths)].map((p) => { const i = { platform: 0, device: 1, emulator: 2, player: 3, current: 4, fire: 4, weapons: 5, priority: 5 }[p] ?? 0; return <button key={p} type="button" className="btn mr-2" onClick={() => go(i)}>{td(`step.${STEPS[i]}`)}</button>; })}</Notice>)}
        {error && <Notice tone={error === "limit" ? "warn" : "error"}>{t(`gen.error.${error}`)}</Notice>}
      </div>

      <div className="mt-8 flex gap-3">
        {step > 0 && <button type="button" className="btn" onClick={() => go(step - 1)}><ArrowLeft size={18} aria-hidden />{t("form.back")}</button>}
        {step < 6 ? <button type="button" className="btn btn-primary flex-1" disabled={!stepOk[step]} onClick={() => go(step + 1)}>{t("form.next")}<ArrowRight size={18} aria-hidden /></button>
          : <button type="button" className="btn btn-primary flex-1" disabled={!parsed.success} onClick={() => void generate()}>{t("gen.go")}</button>}
      </div>
      {Object.keys(data).length > 0 && <button type="button" className="mt-4 min-h-11 text-sm text-mute underline underline-offset-4" onClick={() => draftCell.set({ step: 0, data: {} })}>{t("gen.restart")}</button>}
    </div>
  );
}
