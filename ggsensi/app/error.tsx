"use client";
import { Empty } from "@/components/ui";
import { useT } from "@/lib/i18n";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { const { t } = useT(); return <Empty title={t("er.title")} text={t("er.sub")}><button type="button" className="btn btn-primary" onClick={reset}>{t("er.retry")}</button></Empty>; }
