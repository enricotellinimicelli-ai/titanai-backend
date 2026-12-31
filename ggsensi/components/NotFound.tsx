"use client";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { Empty } from "./ui";
export function NotFound() { const { t } = useT(); return <Empty title={t("nf.title")} text={t("nf.sub")}><Link href="/" className="btn btn-primary">{t("nav.home")}</Link></Empty>; }
