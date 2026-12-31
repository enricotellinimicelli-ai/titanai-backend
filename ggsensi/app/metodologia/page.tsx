import type { Metadata } from "next";
import { Suspense } from "react";
import { Method } from "@/components/Docs";
import { PROVIDER_COMPANY, aiProvider } from "@/lib/ai/grokClient";

export const metadata: Metadata = { title: "Como calculamos sua sensi?" };
export default function Page() {
  return <Suspense><Method provider={PROVIDER_COMPANY[aiProvider()]} /></Suspense>;
}
