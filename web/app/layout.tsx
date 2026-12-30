import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { Agentation } from "agentation";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/silkscreen/latin-400.css";
import ScrollTop from "./scroll-top";
import { pageColors, themeScript } from "./theme";
import "./globals.css";

/** Dark is the default. Light and System add their own color in theme.ts. */
export const viewport: Viewport = { themeColor: pageColors.dark };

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
        <nav aria-label="Skip links">
          <a className="skip-link" href="#main">Skip to main content</a>
        </nav>
        {children}
        <ScrollTop />
        <Analytics />
        {process.env.NODE_ENV === "development" && <Agentation />}
      </body>
    </html>
  );
}
