import type { Page } from "./types";

export default {
  title: "Pregame cutoff",
  lead: "Pick a week and PRESNAP answers as if that week hasn’t been played. Nothing from that game or any later one gets in.",
  blocks: [
    { type: "section", title: "How beforeWeek works", text: "`beforeWeek=6` means every game before Week 6, so Weeks 1 to 5. Here is Amon-Ra St. Brown’s 2025 season at that moment, in receiving yards." },
    {
      type: "figure", name: "cutoff",
      text: "`beforeWeek=6` uses Weeks 1 to 5, which are 45, 115, 77, 70 and 100 yards. That is 407 receiving yards in 5 games, 81.4 a game. Week 6 and later are left out.",
    },
    { type: "text", text: "The cutoff applies to the whole response. Totals, trends, signals, warnings and the opposing defense all stop at the same line." },
    {
      type: "table",
      columns: ["You send", "Weeks used", "What you get"],
      widths: [200, 150],
      rows: [
        ["beforeWeek=6", { wide: "1 to 5", phone: "Weeks 1 to 5" }, "5 games, 81.4 yards a game"],
        ["beforeWeek=10", { wide: "1 to 9", phone: "Weeks 1 to 9" }, "8 games, 79.4 yards a game. Week 8 was a bye."],
        ["beforeWeek=1", { wide: "None", phone: "No weeks" }, { wide: "No games. The average is `null`, never 0.", phone: "The average is `null`, never 0." }],
        ["fullSeason=true", { wide: "1 to 18", phone: "Weeks 1 to 18" }, "The whole regular season. Only on [Player stats]."],
      ],
    },
    { type: "section", title: "Why Week 6 never sees Week 6", text: "Say you test an idea on last season. If Week 6 averages already include the Week 6 game, your test has read the answer and will look better than it is. Season pages have this problem, because they show the season as it ended.\n\nPRESNAP removes the game before it does any math. You can check: the `games` array lists every week behind the answer." },
    { type: "section", title: "See what happened after", text: "When you want to compare, add `includeActual=true`. The result arrives in its own section and never changes the pregame numbers." },
    { type: "code", status: "200 OK", code: `{
  "cutoffWeek": 6,
  "totals": { "yardsPerGame": 81.4, … },
  "actual": {
    "status": "PLAYED",
    "week": 6,
    "opponent": "KC",
    "game": { "receivingYards": 45, … }, …
  }, …
}` },
    { type: "section", title: "What the cutoff can’t undo", text: "The cutoff removes games. It doesn’t rewind the data files themselves." },
    { type: "note", tone: "warning", title: "Corrected stats stay corrected", text: "If the league fixes a Week 3 stat in Week 5, you will see the fixed number even with `beforeWeek=4`. Search always shows a player’s latest name and team." },
  ],
} satisfies Page;
