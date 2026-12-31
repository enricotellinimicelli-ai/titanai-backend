import type { Metadata } from "next";
import { Suspense } from "react";
import { Assistant } from "@/components/assistant/Assistant";

export const metadata: Metadata = { title: "GGSENSI AI" };
export default function Page() {
  return <Suspense><Assistant /></Suspense>;
}
