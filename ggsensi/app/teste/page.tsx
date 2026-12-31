import type { Metadata } from "next";
import { Suspense } from "react";
import { DragTest } from "@/components/DragTest";

export const metadata: Metadata = { title: "Teste de puxada" };
export default function Page() {
  return <Suspense><DragTest /></Suspense>;
}
