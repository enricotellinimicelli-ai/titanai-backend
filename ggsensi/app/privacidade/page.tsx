import type { Metadata } from "next";
import { Suspense } from "react";
import { Privacy } from "@/components/Docs";

export const metadata: Metadata = { title: "Privacidade" };
export default function Page() {
  return <Suspense><Privacy /></Suspense>;
}
