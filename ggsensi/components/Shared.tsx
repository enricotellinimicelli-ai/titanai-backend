"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getWeapon } from "@/data/weapons";
import { supabase } from "@/lib/auth/client";
import { useT } from "@/lib/i18n";
import { decodeShare } from "@/lib/sharing/share";
import { draftCell } from "@/lib/storage/settings";
import { COMPONENTS, shareSchema, type SharePayload } from "@/lib/validation/schemas";
import { Empty, Notice, PageTitle } from "./ui";

export function Shared() {
  const { t, td } = useT();
  const router = useRouter(), slug = useSearchParams().get("c");
  const [p, setP] = useState<SharePayload | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    (async () => {
      if (!slug) return decodeShare(location.hash.slice(1));
      const r = await supabase()?.rpc("get_shared", { p_slug: slug });
      const v = shareSchema.safeParse(r?.data);
      return v.success ? v.data : null;
    })().catch(() => null).then((v) => { if (on) setP(v); });
    return () => { on = false; };
  }, [slug]);
  if (p === undefined) return <p className="text-mute">{t("app.loading")}</p>;
  if (!p) return <Empty title={t("sh.invalid")} text={t("sh.invalid.sub")}><Link href="/gerar" className="btn btn-primary">{t("home.cta")}</Link></Empty>;
  return (
    <div className="space-y-6"><PageTitle title={p.nick ? t("sh.of", { name: p.nick }) : t("sh.title")} sub={[p.device, p.weapons.map((w) => getWeapon(w).name).join(" · ")].filter(Boolean).join(" — ")} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{COMPONENTS.map((c) => <div key={c} className="card"><dt className="text-mute">{td(`comp.${c}`)}</dt><dd className="num text-4xl font-bold">{p.values[c]}</dd></div>)}</dl>
      <Notice>{t("sh.note")}</Notice>
      <button type="button" className="btn btn-primary" onClick={() => { draftCell.set({ step: 0, data: { current: p.values, weapons: p.weapons.map((id) => ({ id })), priority: p.weapons[0], fire: { size: p.fire } } }); router.push("/gerar"); }}>{t("sh.use")}</button>
    </div>
  );
}
