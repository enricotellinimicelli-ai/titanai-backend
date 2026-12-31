"use client";
import Link from "next/link";
import { useState } from "react";
import { Copy, Download, Link2, Share2 } from "lucide-react";
import { cloudConfigured, supabase } from "@/lib/auth/client";
import { useUser } from "@/lib/auth/useUser";
import { useT } from "@/lib/i18n";
import { encodeShare, shareText, toShare } from "@/lib/sharing/share";
import { download, renderCard } from "@/lib/sharing/image";
import { useCell } from "@/lib/storage/local";
import { patchSettings, settings } from "@/lib/storage/settings";
import type { SavedConfig } from "@/lib/validation/schemas";
import { Card, Notice, TextField } from "@/components/ui";

export function ShareBar({ config }: { config: SavedConfig }) {
  const { t, td, locale } = useT();
  const { nick } = useCell(settings);
  const user = useUser();
  const [note, setNote] = useState<string | null>(null);
  const payload = toShare(config, nick);
  const link = () => `${location.origin}/s#${encodeShare(payload)}`;
  const attempt = async (fn: () => Promise<string | null>) => { try { setNote(await fn()); } catch { setNote(t("share.failed")); } };
  const copy = async (s: string, ok: string) => { await navigator.clipboard.writeText(s); return ok; };
  const image = (f: "story" | "square") => attempt(async () => { download(await renderCard(payload, f, td, new Date(config.createdAt).toLocaleDateString(locale), link()), `ggsensi-${f}.png`); return t("share.imageDone"); });
  const share = () => attempt(async () => {
    const d = { title: "GGSENSI", text: shareText(payload, td), url: link() };
    if (!navigator.share) return copy(link(), t("share.linkCopied"));
    try { await navigator.share(d); } catch (e) { if (!(e instanceof Error && e.name === "AbortError")) throw e; }
    return null;
  });
  const revocable = () => attempt(async () => {
    const { data, error } = await supabase()!.from("share_links").insert({ payload }).select("slug").single();
    if (error) throw error;
    return copy(`${location.origin}/s?c=${data.slug}`, t("share.revocableCopied"));
  });
  return (
    <Card title={t("share.title")}><div className="space-y-4">
      <TextField label={t("share.nick")} value={nick} max={24} onChange={(v) => patchSettings({ nick: v })} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button type="button" className="btn" onClick={() => void attempt(() => copy(shareText(payload, td), t("share.copied")))}><Copy size={18} aria-hidden />{t("share.copy")}</button>
        <button type="button" className="btn" onClick={() => void share()}><Share2 size={18} aria-hidden />{t("share.share")}</button>
        <button type="button" className="btn" onClick={() => void attempt(() => copy(link(), t("share.linkCopied")))}><Link2 size={18} aria-hidden />{t("share.link")}</button>
        <button type="button" className="btn" onClick={() => void image("story")}><Download size={18} aria-hidden />{t("share.story")}</button>
        <button type="button" className="btn" onClick={() => void image("square")}><Download size={18} aria-hidden />{t("share.square")}</button>
        {user && <button type="button" className="btn" onClick={() => void revocable()}><Link2 size={18} aria-hidden />{t("share.revocable")}</button>}
      </div>
      <p className="text-sm text-mute">{t("share.privacy")}</p>
      {cloudConfigured && user === null && <p className="text-sm text-mute">{t("share.needLogin")} <Link href="/perfil" className="text-lav underline underline-offset-4">{t("prof.signIn")}</Link></p>}
      {note && <Notice tone="ok">{note}</Notice>}
    </div></Card>
  );
}
