/** Every docs page, in reading order. The menu, tabs, search, links and Previous/Next all come from this list. */
export const tabs = [
  {
    id: "docs",
    label: "Documentation",
    short: "Docs",
    groups: [
      {
        title: "Get started",
        pages: [
          { name: "Introduction", href: "/docs" },
          { name: "Quickstart", href: "/docs/quickstart" },
          { name: "Base URL and versions", href: "/docs/base-url" },
          { name: "Authentication", href: "/docs/authentication" },
          { name: "Run it locally", href: "/docs/run-locally" },
        ],
      },
      {
        title: "Concepts",
        pages: [
          { name: "Pregame cutoff", href: "/docs/pregame-cutoff" },
          { name: "Sample sizes", href: "/docs/sample-sizes" },
          { name: "Missing games", href: "/docs/missing-games" },
          { name: "Data model", href: "/docs/data-model" },
        ],
      },
      {
        title: "Guides",
        pages: [
          { name: "Receiver card in React", href: "/docs/receiver-card" },
          { name: "Chart the last 5 games", href: "/docs/chart-last-5-games" },
          { name: "Backtest your research", href: "/docs/backtest" },
        ],
      },
      {
        title: "Reference",
        pages: [
          { name: "Errors", href: "/docs/errors" },
          { name: "Rate limits", href: "/docs/rate-limits" },
          { name: "Coverage and freshness", href: "/docs/coverage" },
          { name: "Sources and licenses", href: "/docs/sources" },
        ],
      },
      {
        title: "Project",
        pages: [
          { name: "Contributing", href: "/docs/contributing" },
          { name: "Code of conduct", href: "/docs/code-of-conduct" },
          { name: "Security", href: "/docs/security" },
        ],
      },
    ],
  },
  {
    id: "api",
    label: "API reference",
    short: "API",
    groups: [
      {
        title: "Players",
        pages: [
          { name: "Search players", href: "/docs/api/search-players" },
          { name: "Player stats", href: "/docs/api/player-stats" },
        ],
      },
      {
        title: "Research",
        pages: [
          { name: "Matchup", href: "/docs/api/matchup" },
          { name: "Team defense", href: "/docs/api/team-defense" },
          { name: "Similar matchups", href: "/docs/api/similar-matchups" },
          { name: "Teammate absence", href: "/docs/api/teammate-absence" },
          { name: "Season replay", href: "/docs/api/season-replay" },
        ],
      },
      {
        title: "Discovery",
        pages: [
          { name: "Weekly signals", href: "/docs/api/weekly-signals" },
          { name: "Seasons", href: "/docs/api/seasons" },
          { name: "Players in a season", href: "/docs/api/season-players" },
        ],
      },
      { title: "Schemas", pages: [{ name: "Objects", href: "/docs/api/objects" }] },
    ],
  },
  {
    id: "changelog",
    label: "Changelog",
    short: "Changelog",
    groups: [{ title: "Docs", pages: [{ name: "Changelog", href: "/docs/changelog" }] }],
  },
];

export type Tab = (typeof tabs)[number];

/** Names in [brackets] that aren't page names. */
const others: Record<string, string> = {
  "rate limit": "/docs/rate-limits",
  "Data credits": "/data-credits",
  "FAQ": "/faq",
  playground: "/playground",
  "your key": "/docs/authentication",
  "Get a free API key": "/get-key",
  "free API key": "/get-key",
  "run locally": "/docs/run-locally",
  "run it locally": "/docs/run-locally",
  "Data Credits": "/data-credits",
  "Privacy Policy": "/privacy",
  "Terms of Use": "/terms",
  Roadmap: "/roadmap",
  "PRESNAP GitHub repository": "https://github.com/apleboat/nfl-pre-snap",
  issue: "https://github.com/apleboat/nfl-pre-snap/issues",
  "issue on GitHub": "https://github.com/apleboat/nfl-pre-snap/issues",
  "privacy@presnap.dev": "mailto:privacy@presnap.dev",
  "RFC 9457": "https://www.rfc-editor.org/rfc/rfc9457",
  GitHub: "https://github.com/apleboat/nfl-pre-snap/issues",
  "AGPL-3.0": "https://github.com/apleboat/nfl-pre-snap/blob/main/LICENSE",
  MIT: "https://github.com/apleboat/nfl-pre-snap/blob/main/LICENSE-MIT",
  "GNU Affero General Public License v3.0 (AGPL-3.0)": "https://www.gnu.org/licenses/agpl-3.0.html",
  "MIT License": "https://opensource.org/license/mit",
  README: "https://github.com/apleboat/nfl-pre-snap/blob/main/README.md",
  "pipeline README": "https://github.com/apleboat/nfl-pre-snap/blob/main/pipeline/README.md",
  "apleboat/nfl-pre-snap": "https://github.com/apleboat/nfl-pre-snap",
  "existing issues": "https://github.com/apleboat/nfl-pre-snap/issues",
  "open a new issue": "https://github.com/apleboat/nfl-pre-snap/issues/new/choose",
  "support@presnap.dev": "mailto:support@presnap.dev",
  "security@presnap.dev": "mailto:security@presnap.dev",
  nflverse: "https://nflverse.com/",
  "nflverse data and licensing": "https://nflverse.com/data.html#licensing",
  "Contributor Covenant": "https://www.contributor-covenant.org",
  "contributor-covenant.org": "https://www.contributor-covenant.org/version/2/1/code_of_conduct.html",
  "contributor-covenant.org/faq": "https://www.contributor-covenant.org/faq",
  "contributor-covenant.org/translations": "https://www.contributor-covenant.org/translations",
  "Mozilla’s code of conduct enforcement ladder": "https://github.com/mozilla/diversity",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
};

const allPages = tabs.flatMap((tab) => tab.groups.flatMap((group) => group.pages.map((page) => ({ ...page, group: group.title, tab }))));

export function findPage(href: string) {
  return allPages.find((page) => page.href === href);
}

/** The pages before and after this one, within the same tab. */
export function neighbors(href: string) {
  const pages = allPages.filter(({ tab }) => tab === findPage(href)?.tab);
  const index = pages.findIndex((page) => page.href === href);
  return { previous: pages[index - 1], next: pages[index + 1] };
}

/** Where a [name] goes. A name that isn't a page stops the page, so a broken link can't go unnoticed. */
export function linkTo(name: string) {
  const href = allPages.find((page) => page.name === name)?.href ?? others[name];
  if (!href) throw new Error(`The docs link [${name}] matches no page in nav.ts.`);
  return href;
}

export const tabHref = (tab: Tab) => tab.groups[0].pages[0].href;
export const headingId = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
