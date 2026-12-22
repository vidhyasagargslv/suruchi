import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/dm-sans/wght.css";
import "./globals.css";
import { ThemeBootstrap } from "@/components/theme/theme-bootstrap";

export const metadata: Metadata = {
  title: { default: "Suruchi UI", template: "%s · Suruchi UI" },
  description: "Reusable components for the Suruchi application.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><ThemeBootstrap /></head>
      <body>{children}</body>
    </html>
  );
}
