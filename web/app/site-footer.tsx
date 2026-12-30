import type { CSSProperties } from "react";
import Link from "next/link";
import { Football } from "./illustrations";
import PresnapLogo from "./presnap-logo";
import { githubUrl, homePath } from "./requests";
import SystemStatus from "./system-status";
import ThemeSwitch from "./theme-switch";
import styles from "./site-footer.module.css";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Playground", href: "/playground" },
      { label: "Get a free API key", href: "/get-key" },
      { label: "Docs", href: "/docs" },
      { label: "API reference", href: "/docs/api/search-players" },
      { label: "Quickstart", href: "/docs/quickstart" },
      { label: "Roadmap", href: "/roadmap" },
    ],
  },
  {
    title: "Research",
    links: [
      { label: "Stats", href: "/playground?feature=stats" },
      { label: "Matchup", href: "/playground?feature=matchup" },
      { label: "Similar matchups", href: "/playground?feature=similar" },
      { label: "Teammate absence", href: "/playground?feature=absence" },
      { label: "Signals", href: "/playground?feature=signals" },
      { label: "Replay", href: "/playground?feature=replay" },
    ],
  },
  {
    title: "Data",
    links: [
      { label: "Coverage", href: "/docs/coverage" },
      { label: "Data sources", href: "/docs/sources" },
      { label: "Code licenses", href: "/docs/sources#code-licenses" },
      { label: "FAQ", href: "/faq" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "GitHub", href: githubUrl },
      { label: "Changelog", href: "/docs/changelog" },
      { label: "Errors", href: "/docs/errors" },
      { label: "Rate limits", href: "/docs/rate-limits" },
      { label: "Contributing", href: "/docs/contributing" },
      { label: "Security", href: "/docs/security" },
    ],
  },
];

/** Up to four. */
const legal = [
  { label: "Terms of use", href: "/terms" },
  { label: "Privacy policy", href: "/privacy" },
  { label: "Data credits", href: "/data-credits" },
  { label: "Report a problem", href: `${githubUrl}/issues/new/choose` },
];

function FooterLink({ label, href }: { label: string; href: string }) {
  return href.startsWith("http")
    ? <a href={href} target="_blank" rel="noreferrer">{label}</a>
    : <Link href={href}>{label}</Link>;
}

/** Placed from the 50-yard line, with the same column width as the links above it. */
function Field() {
  return (
    <div aria-hidden className={styles.field}>
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((line) => (
        <span key={line} style={{ "--yards": line } as CSSProperties}><b>{5 - Math.abs(line)}</b><b>0</b></span>
      ))}
      <i />
      <div><Football /></div>
    </div>
  );
}

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.links}>
          {columns.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              {links.map((link) => <FooterLink key={link.label} {...link} />)}
            </nav>
          ))}
          <div className={styles.about}>
            <PresnapLogo href={homePath} />
            <p>NFL research with the clock stopped before kickoff.</p>
          </div>
          <div className={styles.controls}>
            <SystemStatus />
            <ThemeSwitch />
          </div>
        </div>
        <div className={styles.legal}>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>{legal[index] && <FooterLink {...legal[index]} />}</div>
          ))}
          <div>
            <p>© 2026 PRESNAP. Data from nflverse.</p>
            <p>PRESNAP is not affiliated with, endorsed by or sponsored by the NFL, its teams or nflverse.</p>
          </div>
        </div>
        <Field />
      </div>
    </footer>
  );
}
