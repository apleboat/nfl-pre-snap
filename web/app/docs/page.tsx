import { redirect } from "next/navigation";
import Link from "next/link";

export default function Docs() {
  if (process.env.NODE_ENV !== "development") redirect("/");

  return (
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
        <p>Search by a full or partial name. Omit <code>name</code> to list every player in the sample.</p>
      </section>
      <section id="receiving-log">
        <h2>Receiving log</h2>
        <code>GET /api/players/00-0036963/receiving?season=2025&amp;beforeWeek=10</code>
        <p>The response includes season totals and weekly stats. <code>season</code> defaults to 2025. Use <code>beforeWeek</code> to include only games before that week.</p>
      </section>
    </main>
  );
}
