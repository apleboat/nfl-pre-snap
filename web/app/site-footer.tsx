import Link from "next/link";
import { Football } from "./illustrations";
import PresnapLogo from "./presnap-logo";
import { githubUrl, homePath } from "./requests";
import styles from "./site-footer.module.css";

// Left out until their pages exist: Terms of service, Privacy policy and Data credits.
const columns = [
  {
    title: "Product",
    links: [
      { label: "Playground", href: "/playground" },
      { label: "Docs", href: "/docs" },
      { label: "API reference", href: "/docs/api/search-players" },
      { label: "Quickstart", href: "/docs/quickstart" },
    ],
  },
  {
    title: "Research",
    links: [
      { label: "Stats", href: "/playground?feature=stats" },
      { label: "Matchup", href: "/playground?feature=matchup" },
      { label: "Signals", href: "/playground?feature=signals" },
      { label: "Replay", href: "/playground?feature=replay" },
    ],
  },
  {
    title: "Data",
    links: [
      { label: "Coverage", href: "/docs/coverage" },
      { label: "Data sources", href: "https://github.com/nflverse" },
      { label: "Questions", href: `${homePath}#questions` },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "GitHub", href: githubUrl },
      { label: "Support", href: `${githubUrl}/issues` },
      { label: "Changelog", href: "/docs/changelog" },
    ],
  },
];

const across = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** Pixel field, drawn outward from the 50-yard line so it stays centered at any width. */
function Field({ step, height, spot, text, className }: {
  /** Pixels between two yard lines. */
  step: number;
  height: number;
  /** Yard lines from midfield to the green line. */
  spot: number;
  text: { size: number; y: number; left: number; right: number };
  className: string;
}) {
  const lines = across(-20, 20);
  const ticks = across(-100, 100).filter((tick) => tick % 5).map((tick) => Math.round((tick * step) / 5));
  return (
    <svg aria-hidden className={className} width="100%" height={height}>
      <svg x="50%" overflow="visible" shapeRendering="crispEdges">
        <path fill="#1a4324" d={lines.filter((line) => line % 2 === 0).map((line) => `M${line * step} 0h${step}v${height}h-${step}Z`).join("")} />
        <path
          fill="#3d7348"
          d={`M${-20 * step} 0h${40 * step}v4h-${40 * step}Z${ticks.map((x) => `M${x} 12h2v8h-2Z`).join("")}${lines.map((line) => `M${line * step} 4h2v${height}h-2Z`).join("")}`}
        />
        <path fill="#80ed65" d={`M${spot * step} 4h4v${height}h-4Z`} />
        {across(-4, 4).map((line) => (
          <g key={line} className={styles.yards} fontSize={text.size}>
            <text x={line * step - text.left} y={text.y} textAnchor="end">{5 - Math.abs(line)}</text>
            <text x={line * step + text.right} y={text.y}>0</text>
          </g>
        ))}
        <Football x={spot * step - (step > 100 ? 52 : 48)} y={step > 100 ? 16 : 8} />
      </svg>
    </svg>
  );
}

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`page-width ${styles.links}`}>
        <div>
          <PresnapLogo href={homePath} />
          <p>NFL research with the clock stopped before kickoff.</p>
        </div>
        <div className={styles.columns}>
          {columns.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              {links.map(({ label, href }) => href.startsWith("http")
                ? <a key={label} href={href} target="_blank" rel="noreferrer">{label}</a>
                : <Link key={label} href={href}>{label}</Link>)}
            </nav>
          ))}
        </div>
      </div>
      <div className={`page-width ${styles.legal}`}>
        <p>© 2026 PRESNAP. Data from nflverse.</p>
        <p>PRESNAP is not affiliated with or endorsed by the NFL or its teams.</p>
      </div>
      <Field className={styles.wide} step={144} height={104} spot={2} text={{ size: 32, y: 75, left: 5, right: 7 }} />
      <Field className={styles.narrow} step={78} height={72} spot={1} text={{ size: 22, y: 55, left: 3, right: 5 }} />
    </footer>
  );
}
