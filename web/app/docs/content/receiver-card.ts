import type { Page } from "./types";

export default {
  title: "Build a receiver card in React",
  lead: "One component for a receiver’s next opponent, average and last 5 games, from a single request.",
  blocks: [
    { type: "section", title: "What you will build", text: "The second card is the same component before the first game of the season." },
    {
      type: "figure", name: "receiver-card",
      text: "The first card shows Amon-Ra St. Brown in Week 10 at WAS: 79.4 yards a game in 8 games, and bars for his last 5 games. Week 4, 70. Week 5, 100. Week 6, 45. Week 7, 86. Week 9, 97. The second card shows him in Week 1 at GB and says “No games yet”.",
    },
    { type: "section", title: "1. Load the matchup", text: "[Matchup] has the opponent, the average and every earlier game, so one request is enough. This file runs on your server, which keeps your key out of the browser." },
    { type: "code", title: "receiver.js", code: `const base = "https://api.presnap.dev/api/v1";

export async function getReceiver(id, season, week) {
  const res = await fetch(
    \`\${base}/players/\${id}/matchup?season=\${season}&week=\${week}\`,
    { headers: { "X-API-Key": process.env.PRESNAP_KEY } }
  );
  if (!res.ok) throw new Error(\`PRESNAP answered \${res.status}\`);
  return res.json();
}` },
    { type: "section", title: "2. Write the card", text: "The card only draws. It gets its data from the page, so it works in any React app." },
    { type: "code", title: "receiver-card.jsx", code: `export function ReceiverCard({ data }) {
  const { player, opponent, week } = data;
  const { weeks } = player.trends.last5;
  const games = player.games.filter((g) => weeks.includes(g.week));
  const most = Math.max(...games.map((g) => g.receivingYards), 1);
  const place = opponent?.venue === "AWAY" ? "at" : "vs";

  return (
    <article className="receiver">
      <h3>{data.playerName}</h3>
      <p>Week {week} {opponent ? \`\${place} \${opponent.team}\` : "bye"}</p>

      {player.sampleSize === 0 ? <p>No games yet</p> : (
        <>
          <strong>{player.totals.yardsPerGame}</strong>
          <span> yards a game, {player.sampleSize} games</span>
          <div className="bars">
            {games.map((g) => (
              <div key={g.week}>
                {g.receivingYards}
                <i style={{ height: (g.receivingYards / most) * 60 }} />
                <small>{g.week}</small>
              </div>
            ))}
          </div>
        </>
      )}
    </article>
  );
}` },
    { type: "section", title: "3. Add the styles" },
    { type: "code", title: "receiver.css", code: `.receiver { padding: 24px; border: 1px solid #324236; border-radius: 10px; }
.receiver strong { font-size: 32px; }
.bars { display: flex; align-items: end; gap: 8px; margin-top: 20px; }
.bars div { display: grid; flex: 1; text-align: center; }
.bars i { background: #2a9fe3; border-radius: 2px; }` },
    { type: "section", title: "4. Put it on a page", text: "This is a Next.js page. In another app, call `getReceiver` on your server and pass the answer to the card." },
    { type: "code", title: "page.jsx", code: `import { getReceiver } from "./receiver";
import { ReceiverCard } from "./receiver-card";
import "./receiver.css";

export default async function Page() {
  const data = await getReceiver("00-0036963", 2025, 10);
  return <ReceiverCard data={data} />;
}` },
    { type: "section", title: "Get it right", text: "Show the number of games next to the average. 79.4 yards means less after 2 games than after 8.\n\nOn a bye, `opponent` is `null`. The card writes “bye” and still shows the last 5 games.\n\nWhen `sampleSize` is 0, the average is `null`. Write “No games yet” instead of 0." },
  ],
} satisfies Page;
