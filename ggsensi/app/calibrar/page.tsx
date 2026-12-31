import type { Metadata } from "next";
import { Suspense } from "react";
import { Calibrate } from "@/components/Calibrate";

export const metadata: Metadata = { title: "Calibrar" };
export default function Page() {
  return <Suspense><Calibrate /></Suspense>;
}
