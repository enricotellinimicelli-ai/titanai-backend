import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { Shell } from "@/components/Shell";
import "./globals.css";

// Served by us with a size-matched fallback, so text neither waits for the font nor jumps.
const sans = localFont({ src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", variable: "--f-sans", weight: "100 900", display: "swap" });
const display = localFont({ src: "../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2", variable: "--f-display", weight: "300 700", display: "swap" });
const mono = localFont({ src: "../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2", variable: "--f-mono", weight: "100 800", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "GGSENSI — Sua sensibilidade. Sua precisão.", template: "%s · GGSENSI" },
  description: "Sensibilidade personalizada para Free Fire, calibrada com os seus próprios testes.",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
  openGraph: { title: "GGSENSI", description: "Sua sensibilidade. Sua precisão.", images: ["/icons/icon-512.png"] },
  appleWebApp: { capable: true, title: "GGSENSI", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#07060b", viewportFit: "cover", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="pt-BR" className={`${sans.variable} ${display.variable} ${mono.variable}`} suppressHydrationWarning><body><Shell>{children}</Shell></body></html>;
}
