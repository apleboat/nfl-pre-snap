import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Agentation } from "agentation";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/silkscreen/latin-400.css";
import { pageColors, themeScript } from "./theme";
import "./globals.css";

/** On System the browser picks one. A picked theme adds its own in theme.ts. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: pageColors.light },
    { media: "(prefers-color-scheme: dark)", color: pageColors.dark },
  ],
};

export const metadata: Metadata = {
  title: "PRESNAP",
  icons: { icon: "/logo/icon.svg" },
  description: "NFL receiving research and weekly player logs.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script adds the picked theme to this element before React starts, so React must accept the difference.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        {process.env.NODE_ENV === "development" && <Agentation />}
      </body>
    </html>
  );
}
