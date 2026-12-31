"use client";
import Link from "next/link";
import { ALGORITHM_VERSION } from "@/lib/engine/sensitivityEngine";
import { useT, type Key } from "@/lib/i18n";
import { PageTitle } from "./ui";

function Doc({ id, title, sub, count, provider = "" }: { provider?: string; id: string; title: Key; sub: Key; count: number }) {
  const { t, td } = useT();
  return <article className="max-w-[68ch]"><PageTitle title={t(title)} sub={t(sub, { version: ALGORITHM_VERSION })} />{Array.from({ length: count }, (_, i) => <section key={i} className="mb-7"><h2 className="mb-2 text-xl font-semibold">{td(`${id}.${i + 1}.h`)}</h2><p className="leading-relaxed text-lav">{td(`${id}.${i + 1}.p`).replaceAll("{provider}", provider)}</p></section>)}</article>;
}
export const Method = ({ provider }: { provider: string }) => <Doc provider={provider} id="met" title="met.title" sub="met.sub" count={7} />;
export const Help = () => <Doc id="help" title="nav.help" sub="help.sub" count={6} />;
export const Terms = () => <Doc id="terms" title="terms.title" sub="terms.sub" count={4} />;
export function Privacy({ provider }: { provider: string }) { const { t } = useT(); return <><Doc provider={provider} id="priv" title="nav.privacy" sub="priv.sub" count={6} /><Link href="/termos" className="text-glow underline underline-offset-4">{t("terms.title")}</Link></>; }
