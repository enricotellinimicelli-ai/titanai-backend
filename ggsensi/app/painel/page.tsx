import type { Metadata } from "next";
import { Dashboard } from "@/components/community/Dashboard";

export const metadata: Metadata = { title: "Painel", robots: { index: false, follow: false } };
export default function Page() {
  return <Dashboard />;
}
