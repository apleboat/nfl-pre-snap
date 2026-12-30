import type { Page } from "./types";

export default {
  title: "Backtest your research",
  lead: "Test an idea on a finished season, using only what was known before each game.",
  blocks: [
    { type: "section", title: "What you will find out", text: "Which number came closer to a receiver’s next game: the season average, or the last 3 games?" },
    {
      type: "figure", name: "backtest",
      text: "Amon-Ra St. Brown’s receiving yards in Weeks 4 to 18 of 2025, each next to his season average before that game. The season average was 37.0 yards off a game. The last 3 games were 38.4 yards off a game.",
    },
    { type: "section", title: "1. Get the season", text: "[Season replay] returns every week with the averages from before it. `includeActual=true` adds the result." },
    { type: "code", code: {
      TypeScript: `const base = "https://api.presnap.dev/api/v1";
const res = await fetch(
  base + "/players/00-0036963/replay?season=2025&includeActual=true",
  { headers: { "X-API-Key": process.env.PRESNAP_KEY! } }
);
const replay = await res.json();`,
      Python: `import os, requests

base = "https://api.presnap.dev/api/v1"
res = requests.get(
    base + "/players/00-0036963/replay?season=2025&includeActual=true",
    headers={"X-API-Key": os.environ["PRESNAP_KEY"]}
)
replay = res.json()`,
    } },
    { type: "section", title: "2. Line up each week", text: "Keep the weeks the player was in the game and had at least 3 earlier games. That leaves 14 of 18." },
    { type: "code", code: {
      TypeScript: `const games = replay.weeks
  .filter((w) => w.actual.status === "PLAYED")
  .filter((w) => w.player.sampleSize >= 3)
  .map((w) => ({
    season: w.player.totals.yardsPerGame,
    last3: w.player.trends.last3.receiving.yardsPerGame,
    actual: w.actual.game.receivingYards,
  }));`,
      Python: `games = [
    {
        "season": w["player"]["totals"]["yardsPerGame"],
        "last3": w["player"]["trends"]["last3"]["receiving"]["yardsPerGame"],
        "actual": w["actual"]["game"]["receivingYards"],
    }
    for w in replay["weeks"]
    if w["actual"]["status"] == "PLAYED" and w["player"]["sampleSize"] >= 3
]`,
    } },
    { type: "section", title: "3. Measure the miss", text: "For each week, take the distance between the average and the result. Then average those distances. Lower is better." },
    { type: "code", code: {
      TypeScript: `const miss = (pick) =>
  games.reduce((sum, g) => sum + Math.abs(g.actual - pick(g)), 0) /
  games.length;

miss((g) => g.season); // 37.0
miss((g) => g.last3); // 38.4`,
      Python: `def miss(pick):
    return sum(abs(g["actual"] - g[pick]) for g in games) / len(games)

miss("season")  # 37.0
miss("last3")  # 38.4`,
    } },
    { type: "section", title: "4. Try more players", text: "Run the same code for two more receivers. The last 3 games were closer for Jefferson and further off for Chase, so one player can’t settle it." },
    {
      type: "table", plain: true,
      columns: ["Player, 2025", "Games", "Season average", "Last 3 games"],
      widths: [230, 110, 190],
      rows: [
        ["Amon-Ra St. Brown", { wide: "14", phone: "14 games" }, { wide: "37.0 yards off", phone: "Season average, 37.0 yards off" }, { wide: "38.4 yards off", phone: "Last 3 games, 38.4 yards off" }],
        ["Justin Jefferson", { wide: "14", phone: "14 games" }, { wide: "36.7 yards off", phone: "Season average, 36.7 yards off" }, { wide: "31.8 yards off", phone: "Last 3 games, 31.8 yards off" }],
        ["Ja’Marr Chase", { wide: "13", phone: "13 games" }, { wide: "35.6 yards off", phone: "Season average, 35.6 yards off" }, { wide: "40.6 yards off", phone: "Last 3 games, 40.6 yards off" }],
      ],
    },
    { type: "section", title: "Get it right", text: "Use `actual` only to check the answer. Everything outside it was known before kickoff.\n\nKeep the bad weeks. St. Brown left Week 13 after 4 snaps with 0 yards, and that game counts.\n\nChoose your rule on one season, then test it on another. A rule that only works on the season you built it from isn’t a finding." },
    { type: "note", title: "Save the replay", text: "Each season is about 800 KB. Store the response and run your test on the copy, so you stay under the [rate limit]." },
  ],
} satisfies Page;
