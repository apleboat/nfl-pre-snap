import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/silkscreen/latin-400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "PRESNAP",
  icons: { icon: "/logo/icon.svg" },
  description: "NFL receiving research and weekly player logs.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
