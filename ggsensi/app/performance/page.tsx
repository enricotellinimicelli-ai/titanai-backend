import type { Metadata } from "next";
import { Suspense } from "react";
import { Performance } from "@/components/Performance";

export const metadata: Metadata = { title: "Performance" };
export default function Page() {
  return <Suspense><Performance /></Suspense>;
}
