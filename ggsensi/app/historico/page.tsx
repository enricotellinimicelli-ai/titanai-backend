import type { Metadata } from "next";
import { Suspense } from "react";
import { HistoryView } from "@/components/HistoryView";

export const metadata: Metadata = { title: "Histórico" };
export default function Page() {
  return <Suspense><HistoryView /></Suspense>;
}
