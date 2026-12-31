import type { Metadata } from "next";
import { Suspense } from "react";
import { Shared } from "@/components/Shared";

export const metadata: Metadata = { title: "Sensi compartilhada" };
export default function Page() {
  return <Suspense><Shared /></Suspense>;
}
