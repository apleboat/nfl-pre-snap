import { redirect } from "next/navigation";
import Link from "next/link";
import SiteFooter from "../site-footer";

export default function Docs() {
  if (process.env.NODE_ENV !== "development") redirect("/");

  return (
    <>
      <main className="page-width docs">
        <Link href="/dev">← PRESNAP</Link>
        <h1>API documentation</h1>
        <section id="quickstart">
          <h2>Quickstart</h2>
          <p>Start with a player search, then use the result’s player ID to request the receiving log.</p>
          <Link href="/dev#playground">Open the playground →</Link>
        </section>
        <section id="player-search">
          <h2>Player search</h2>
          <code>GET /api/players?name=amon</code>
          <p>Search by a full or partial name. Omit <code>name</code> to list every player in the database.</p>
        </section>
        <section id="receiving-log">
          <h2>Receiving log</h2>
          <code>GET /api/players/00-0036963/receiving?season=2025&amp;beforeWeek=10</code>
          <p>The response includes season totals and weekly stats. <code>season</code> defaults to 2025. Use <code>beforeWeek</code> to include only games before that week.</p>
        </section>
        <section id="trends">
          <h2>Player stats and trends</h2>
          <code>GET /api/players/00-0033873/trends?season=2024&amp;week=10</code>
          <p>Use /stats or /trends for the same game log. Each window shows games used, receiving, rushing and passing production, and warnings. Week 10 includes Weeks 1–9 only.</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
