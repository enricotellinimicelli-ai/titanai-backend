import type { Metadata } from "next";
import { Suspense } from "react";
import { HudEditor } from "@/components/HudEditor";

export const metadata: Metadata = { title: "HUD inteligente" };
export default function Page() {
  return <Suspense><HudEditor /></Suspense>;
}
