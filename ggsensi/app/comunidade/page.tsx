import type { Metadata } from "next";
import { Suspense } from "react";
import { Community } from "@/components/community/Community";

export const metadata: Metadata = { title: "Comunidade" };
export default function Page() {
  return <Suspense><Community /></Suspense>;
}
