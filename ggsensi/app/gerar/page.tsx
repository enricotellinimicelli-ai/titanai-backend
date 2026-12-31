import type { Metadata } from "next";
import { Suspense } from "react";
import { Generator } from "@/components/generator/Generator";

export const metadata: Metadata = { title: "Gerar" };
export default function Page() {
  return <Suspense><Generator /></Suspense>;
}
