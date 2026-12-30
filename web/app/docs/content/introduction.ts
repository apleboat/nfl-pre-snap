import type { Page } from "./types";

export default {
  title: "PRESNAP docs",
  lead: "Find a player, pick a week and get only the games played before it. Your first request takes a few minutes.",
  blocks: [
    { type: "section", title: "What PRESNAP is", text: "PRESNAP is an NFL research API for developers, analysts and anyone testing an idea about football. It covers player stats and team defense from 1999 on, and snap counts from 2013. Choose a week and every answer uses only the games played before that week, so your research never sees a result it could not have known. Each response also lists the games it used, so you can check the math yourself." },
    { type: "section", title: "Try a task", text: "Pick a task and copy the request. They run as they are once [your key] is saved. No key yet? [Get a free API key]." },
    {
      type: "examples",
      tasks: [
        {
          title: "Find a player",
          about: "Search by full or partial name",
          path: "/players?name=amon%20ra",
          response: `[{
  "playerId": "00-0036963",
  "name": "Amon-Ra St. Brown",
  "team": "DET", …
}]`,
        },
        {
          title: "Get a receiving log",
          about: "Every game, plus season totals",
          path: "/players/00-0036963/stats?season=2025&fullSeason=true",
          response: `{
  "playerName": "Amon-Ra St. Brown",
  "sampleSize": 17,
  "totals": { "receivingYards": 1401, … },
  "games": [ … ], …
}`,
        },
        {
          title: "Get trends before Week 6",
          about: "Season, last 3 and last 5 games",
          path: "/players/00-0036963/stats?season=2025&beforeWeek=6",
          response: `{
  "sampleSize": 5,
  "trends": {
    "last3": { "receiving": { "yardsPerGame": 82.3, … }, … }, …
  }, …
}`,
        },
        {
          title: "Research a matchup",
          about: "A player and the defense they face",
          path: "/players/00-0036963/matchup?season=2025&week=10",
          response: `{
  "opponent": { "team": "WAS", … },
  "defense": { "sampleSize": 9, … }, …
}`,
        },
        {
          title: "See who changed roles",
          about: "Players with a new workload",
          path: "/signals?season=2025&week=13&position=WR",
          response: `{
  "items": [{
    "playerName": "Michael Wilson",
    "team": "ARI", …
  }, … ], …
}`,
        },
      ],
    },
    { type: "section", title: "Know these three things first" },
    {
      type: "table", plain: true,
      columns: ["Topic", "In short"],
      widths: [260],
      rows: [
        ["[Pregame cutoff]", "Week 6 research uses Weeks 1 to 5. The Week 6 game never appears in it."],
        ["[Sample sizes]", "Every average comes with the number of games behind it, and a warning when there are too few."],
        ["[Missing games]", "A bye, a zero and an empty sample are three different answers."],
      ],
    },
  ],
} satisfies Page;
