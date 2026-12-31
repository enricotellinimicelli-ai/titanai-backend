import type { Metadata } from "next";
import { Suspense } from "react";
import { Ranking } from "@/components/community/Community";

export const metadata: Metadata = { title: "Ranking" };
export default function Page() {
  return <Suspense><Ranking /></Suspense>;
}
