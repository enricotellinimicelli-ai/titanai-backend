import type { Metadata } from "next";
import { Suspense } from "react";
import { Method } from "@/components/Docs";

export const metadata: Metadata = { title: "Como calculamos sua sensi?" };
export default function Page() {
  return <Suspense><Method /></Suspense>;
}
