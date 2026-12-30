import { seasons, weeks } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Player stats",
  lead: "One player’s games in a season, with totals and recent form. Set a week to see only what came before it.",
  api: {
    path: "/players/{playerId}/stats",
    fields: [
      { name: "playerId", value: "00-0036963" },
      { name: "season", value: "2025", options: seasons },
      { name: "beforeWeek", value: "6", options: ["Any", ...weeks] },
      { name: "without", placeholder: "None" },
      { name: "includeActual", toggle: true },
    ],
    example: `{
  "playerId": "00-0036963",
  "playerName": "Amon-Ra St. Brown",
  "position": "WR",
  "season": 2025,
  "cutoffWeek": 6,
  "sampleSize": 5,
  "totals": {
    "games": 5,
    "targets": 41,
    "receptions": 35,
    "receivingYards": 407,
    "receivingTds": 6,
    "yardsPerGame": 81.4
  },
  "trends": {
    "last3": {
      "sampleSize": 3,
      "weeks": [3, 4, 5],
      "receiving": {
        "yards": 247,
        "yardsPerGame": 82.3
      },
      "warnings": [
        "Small sample: fewer than 4 games."
      ]
    }, …
  },
  "games": [ … ],
  "warnings": []
}`,
  },
  blocks: [
    { type: "text", text: "`/receiving` and `/trends` return the same response, so use whichever name reads best in your code." },
    { type: "section", title: "Path" },
    {
      type: "fields",
      fields: [
        { name: "playerId", type: "string", rule: "Required", text: "The player’s GSIS ID. Get it from [Search players]." },
      ],
    },
    { type: "section", title: "Query" },
    {
      type: "fields",
      fields: [
        { name: "season", type: "integer", rule: "Default 2025", text: "The regular season to read." },
        { name: "beforeWeek", type: "integer", rule: "Optional", text: "Uses only games before this week, 1 to 18. `week` works too." },
        { name: "fullSeason", type: "boolean", rule: "Default false", text: "Uses every regular-season game in the season. This is not a pregame view." },
        { name: "without", type: "string", rule: "Optional", text: "A teammate’s player ID. Adds a comparison of games with and without them." },
        { name: "includeActual", type: "boolean", rule: "Default false", text: "Adds what happened that week in a separate `actual` section. Needs `beforeWeek`." },
      ],
    },
    { type: "section", title: "Response", text: "These are the fields most people use. [Objects] lists all of them." },
    {
      type: "fields",
      fields: [
        { name: "sampleSize", type: "integer", text: "How many games the answer uses." },
        { name: "totals", type: "SeasonTotals", text: "Targets, catches, yards and touchdowns, plus yards per game." },
        { name: "trends", type: "Trends", text: "Receiving, rushing and passing for the season, last 3 and last 5 games." },
        { name: "games", type: "Game[]", text: "One entry per game, in order." },
        { name: "warnings", type: "string[]", text: "Reasons to be careful with the averages." },
      ],
    },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "The week is outside 1 to 18, `includeActual` has no week, or the `without` player wasn’t a teammate in those games."],
        ["404", "No player has that ID, or the ID in `without`."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
