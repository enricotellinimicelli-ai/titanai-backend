import type { Metadata } from "next";
import { Suspense } from "react";
import { Help } from "@/components/Docs";

export const metadata: Metadata = { title: "Ajuda" };
export default function Page() {
  return <Suspense><Help /></Suspense>;
}
