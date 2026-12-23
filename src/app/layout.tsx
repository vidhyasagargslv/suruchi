import { StreamedSkeletons } from "@/components/motion/skeleton-reveal";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";
import { ThemeBootstrap } from "@/components/theme/theme-bootstrap";

export const metadata: Metadata = {
  title: { default: "Suruchi", template: "%s · Suruchi" },
  description: "Suruchi owner dashboard and financial reports.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><ThemeBootstrap /></head>
      <body><StreamedSkeletons />{children}</body>
    </html>
  );
}
