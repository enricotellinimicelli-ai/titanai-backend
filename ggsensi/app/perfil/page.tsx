import type { Metadata } from "next";
import { Suspense } from "react";
import { Profile } from "@/components/Profile";

export const metadata: Metadata = { title: "Perfil" };
export default function Page() {
  return <Suspense><Profile /></Suspense>;
}
