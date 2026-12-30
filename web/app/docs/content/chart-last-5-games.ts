import type { Page } from "./types";

export default {
  title: "Chart a player’s last 5 games",
  lead: "Turn one request into a small bar chart, with the average and the number of games beside it.",
  blocks: [
    { type: "section", title: "What you will build" },
    {
      type: "figure", name: "last-5-chart",
      text: "Amon-Ra St. Brown’s receiving yards in his last 5 games before Week 10 of 2025: Week 4, 70. Week 5, 100. Week 6, 45. Week 7, 86. Week 9, 97. The average is 79.6 a game.",
    },
    { type: "section", title: "1. Get the games", text: "Set `beforeWeek` so the chart matches what you knew at the time." },
    { type: "request", path: "/players/00-0036963/stats?season=2025&beforeWeek=10" },
    { type: "section", title: "2. Keep the last 5", text: "`trends.last5.weeks` tells you which games count. Don’t take the last 5 week numbers yourself, or a bye will leave a hole." },
    { type: "code", code: {
      TypeScript: `const last5 = data.trends.last5;
const games = data.games.filter((g) => last5.weeks.includes(g.week));
// Weeks 4, 5, 6, 7 and 9`,
      Python: `last5 = data["trends"]["last5"]
games = [g for g in data["games"] if g["week"] in last5["weeks"]]
# Weeks 4, 5, 6, 7 and 9`,
    } },
    { type: "section", title: "3. Draw the bars" },
    { type: "code", code: {
      TypeScript: `const most = Math.max(...games.map((g) => g.receivingYards), 1);

const bars = games.map((g) => ({
  label: "Week " + g.week,
  value: g.receivingYards,
  height: Math.round((g.receivingYards / most) * 140),
}));

const average = last5.receiving.yardsPerGame; // 79.6`,
      Python: `most = max([g["receivingYards"] for g in games] + [1])

bars = [
    {
        "label": f"Week {g['week']}",
        "value": g["receivingYards"],
        "height": round(g["receivingYards"] / most * 140),
    }
    for g in games
]

average = last5["receiving"]["yardsPerGame"]  # 79.6`,
    } },
    { type: "section", title: "Get it right", text: "Start the bars at zero, so a 45 yard game looks like about half of a 97 yard game.\n\nShow `last5.sampleSize` when it is below 5. Early in the season there are fewer games.\n\nIf `average` is `null`, write “No games yet” instead of 0." },
  ],
} satisfies Page;
