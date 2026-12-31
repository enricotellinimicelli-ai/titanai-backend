import type { Metadata } from "next";
import { Suspense } from "react";
import { Results } from "@/components/results/Results";

export const metadata: Metadata = { title: "Resultado" };
export default function Page() {
  return <Suspense><Results /></Suspense>;
}
