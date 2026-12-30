import { seasons, teamCodes, weeks } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Team defense",
  lead: "The passing yards, rushing yards and points a defense allowed before a given week.",
  api: {
    path: "/teams/{team}/defense",
    fields: [
      { name: "team", value: "WAS", options: teamCodes },
      { name: "season", value: "2025", options: seasons },
      { name: "beforeWeek", value: "10", options: weeks },
    ],
    example: `{
  "team": "WAS",
  "season": 2025,
  "beforeWeek": 10,
  "sampleSize": 9,
  "weeks": [1, 2, 3, 4, 5, 6, 7, 8, 9],
  "passingYardsAllowed": {
    "sampleSize": 9,
    "total": 2417,
    "perGame": 268.6
  },
  "rushingYardsAllowed": {
    "sampleSize": 9,
    "total": 1123,
    "perGame": 124.8
  },
  "pointsAllowed": {
    "sampleSize": 9,
    "total": 236,
    "perGame": 26.2
  },
  "games": [
    {
      "week": 1,
      "gameId": "2025_01_NYG_WAS",
      "opponent": "NYG",
      "passingYardsAllowed": 168,
      "rushingYardsAllowed": 74,
      "pointsAllowed": 6
    }, …
  ],
  "warnings": []
}`,
  },
  blocks: [
    { type: "section", title: "Path" },
    {
      type: "fields",
      fields: [
        { name: "team", type: "string", rule: "Required", text: "The team’s code, such as `WAS`. Older codes work too, so `OAK` returns `LV`." },
      ],
    },
    { type: "section", title: "Query" },
    {
      type: "fields",
      fields: [
        { name: "season", type: "integer", rule: "Required", text: "The regular season to read." },
        { name: "beforeWeek", type: "integer", rule: "Required", text: "Uses only games before this week, 1 to 18. `week` doesn’t work here." },
      ],
    },
    { type: "section", title: "Response", text: "[Matchup] returns this same object as `defense`." },
    {
      type: "fields",
      fields: [
        { name: "sampleSize", type: "integer", text: "How many games the answer uses." },
        { name: "passingYardsAllowed", type: "Allowed", text: "`total` and `perGame`, with the number of games behind them in `sampleSize`." },
        { name: "rushingYardsAllowed", type: "Allowed", text: "The same three fields for rushing yards." },
        { name: "pointsAllowed", type: "Allowed", text: "The same three fields for points." },
        { name: "games", type: "object[]", text: "One entry per game, in order. A number the source doesn’t have is `null`." },
        { name: "warnings", type: "string[]", text: "Notes on small samples and missing results." },
      ],
    },
    { type: "section", title: "No earlier games", text: "Before Week 1, `sampleSize` is 0 and each `perGame` is `null`. It isn’t zero, because the defense hasn’t played yet." },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "The week is outside 1 to 18, or `season` or `beforeWeek` is missing."],
        ["404", "That team has no games in that season, or the season has no such week."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
