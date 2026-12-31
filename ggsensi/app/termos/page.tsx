import type { Metadata } from "next";
import { Suspense } from "react";
import { Terms } from "@/components/Docs";

export const metadata: Metadata = { title: "Termos" };
export default function Page() {
  return <Suspense><Terms /></Suspense>;
}
