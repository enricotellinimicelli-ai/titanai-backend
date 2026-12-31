import type { Metadata } from "next";
import { Suspense } from "react";
import { Privacy } from "@/components/Docs";
import { PROVIDER_COMPANY, aiProvider } from "@/lib/ai/grokClient";

export const metadata: Metadata = { title: "Privacidade" };
export default function Page() {
  return <Suspense><Privacy provider={PROVIDER_COMPANY[aiProvider()]} /></Suspense>;
}
