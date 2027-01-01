import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/silkscreen/latin-400.css";
import { siteUrl } from "./requests";
import ScrollTop from "./scroll-top";
import { pageColors, themeScript } from "./theme";
import "./globals.css";

/** Dark is the default. Light and System add their own color in theme.ts. */
export const viewport: Viewport = { themeColor: pageColors.dark };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "PRESNAP",
  icons: { icon: "/logo/icon.svg" },
  description: "NFL research using only the games played before the week you pick.",
  // "./" is the page being shown, without its query string.
  alternates: { canonical: "./" },
  // Each page's own title and description fill in the rest. The picture is opengraph-image.png.
  openGraph: { type: "website", siteName: "PRESNAP", url: "./" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script adds the picked theme to this element before React starts, so React must accept the difference.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The headings' font. Loading it early keeps them from changing size after they show. */}
        <link rel="preload" href="/fonts/CourbeSans.otf.otf" as="font" type="font/otf" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <nav aria-label="Skip links">
          <a className="skip-link" href="#main">Skip to main content</a>
        </nav>
        {children}
        <ScrollTop />
        <Analytics />
      </body>
    </html>
  );
}
