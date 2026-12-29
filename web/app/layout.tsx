import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Agentation } from "agentation";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/silkscreen/latin-400.css";
import "./globals.css";

export const viewport: Viewport = { themeColor: "#050905" };

export const metadata: Metadata = {
  title: "PRESNAP",
  icons: { icon: "/logo/icon.svg" },
  description: "NFL receiving research and weekly player logs.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {process.env.NODE_ENV === "development" && <Agentation />}
      </body>
    </html>
  );
}
