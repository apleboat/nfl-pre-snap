import { ArrowUpRight, EqualApproximately, Hash, History, UserMinus, Users } from "lucide-react";

/** The playground's endpoints. The top bar and the footer link to them. */
export const features = [
  { id: "stats", label: "Stats", description: "Averages and totals", Icon: Hash },
  { id: "matchup", label: "Matchup", description: "Player vs. defense", Icon: Users },
  { id: "similar", label: "Similar matchups", description: "Comparable players", Icon: EqualApproximately },
  { id: "absence", label: "Teammate absence", description: "With and without splits", Icon: UserMinus },
  { id: "signals", label: "Signals", description: "Role and usage changes", Icon: ArrowUpRight },
  { id: "replay", label: "Replay", description: "Week-by-week results", Icon: History },
] as const;

export const research = features.map(({ id, ...feature }) => ({ ...feature, href: `/playground?feature=${id}` }));

/** Pages that both the top bar and the footer link to. */
export const pages = {
  playground: { label: "Playground", href: "/playground" },
  docs: { label: "Docs", href: "/docs" },
  quickstart: { label: "Quickstart", href: "/docs/quickstart", description: "Your first request" },
  reference: { label: "API reference", href: "/docs/api/search-players", description: "Every endpoint" },
  limits: { label: "Rate limits", href: "/docs/rate-limits", description: "Requests by plan" },
  coverage: { label: "Coverage", href: "/docs/coverage", description: "Seasons and updates" },
  sources: { label: "Data sources", href: "/docs/sources", description: "nflverse and its licenses" },
  faq: { label: "FAQ", href: "/faq", description: "Plans, licensing and hosting" },
  changelog: { label: "Changelog", href: "/docs/changelog", description: "What changed in the API" },
  roadmap: { label: "Roadmap", href: "/roadmap", description: "What comes next" },
  contributing: { label: "Contributing", href: "/docs/contributing", description: "Report or fix something" },
};
