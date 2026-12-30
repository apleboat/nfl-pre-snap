import { seasons, weeks } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Teammate absence",
  lead: "A player’s averages in games a teammate played, next to games the teammate missed.",
  api: {
    path: "/players/{playerId}/teammate-absence",
    fields: [
      { name: "playerId", value: "00-0036252" },
      { name: "season", value: "2023", options: seasons },
      { name: "week", value: "12", options: weeks },
      { name: "without", value: "00-0035289", placeholder: "None" },
      { name: "includeActual", toggle: true },
    ],
    example: `{
  "playerId": "00-0036252",
  "playerName": "Michael Pittman",
  "season": 2023,
  "cutoffWeek": 12,
  "teammateAbsence": {
    "teammate": {
      "playerId": "00-0035289",
      "playerName": "Gardner Minshew",
      "position": "QB"
    },
    "played": {
      "gameCount": 9,
      "weeks": [1, 2, 3, 5, 6, 7, 8, 9, 10],
      "averages": {
        "targets": 10.333333333333334,
        "receivingYards": 73.55555555555556, …
      }, …
    },
    "didNotPlay": {
      "gameCount": 1,
      "weeks": [4],
      "averages": {
        "targets": 5,
        "receivingYards": 15, …
      }, …
    },
    "unknownWeeks": [],
    "difference": {
      "targets": -5.333333333333334,
      "receivingYards": -58.55555555555556, …
    },
    "warnings": [ … ]
  },
  "suggestedTeammates": [],
  "teammateOptions": [ … ]
}`,
  },
  blocks: [
    { type: "section", title: "Path" },
    {
      type: "fields",
      fields: [
        { name: "playerId", type: "string", rule: "Required", text: "The player whose averages you want. Get the ID from [Search players]." },
      ],
    },
    { type: "section", title: "Query" },
    {
      type: "fields",
      fields: [
        { name: "season", type: "integer", rule: "Required", text: "The regular season to read." },
        { name: "week", type: "integer", rule: "Required", text: "The week to research, 1 to 18. Only earlier games are used." },
        { name: "without", type: "string", rule: "Optional", text: "The teammate’s player ID. Leave it out to get suggestions." },
        { name: "includeActual", type: "boolean", rule: "Default false", text: "Adds what happened that week in a separate `actual` section." },
      ],
    },
    { type: "section", title: "Find a teammate", text: "Leave out `without` and `suggestedTeammates` lists up to 5 regulars who missed a game, largest change first. `teammateOptions` lists everyone you can send." },
    { type: "code", status: "200 OK", code: `"suggestedTeammates": [
  {
    "teammate": {
      "playerId": "00-0035289",
      "playerName": "Gardner Minshew",
      "position": "QB"
    },
    "metric": "targets",
    "change": -5.333333333333334,
    "strength": 1.777777777777778,
    "missedWeeks": [4]
  }
]` },
    { type: "section", title: "Response", text: "These fields are inside `teammateAbsence`, which is only there when you send `without`." },
    {
      type: "fields",
      fields: [
        { name: "played", type: "object", text: "Games the teammate played: `gameCount`, `weeks`, `averages` and `counts`." },
        { name: "didNotPlay", type: "object", text: "Games the teammate missed, with the same four fields." },
        { name: "unknownWeeks", type: "integer[]", text: "Weeks where the data can’t show whether the teammate played. Neither side uses them." },
        { name: "difference", type: "object", text: "The average without the teammate minus the average with them. Below zero means less without them." },
        { name: "warnings", type: "string[]", text: "Notes on small groups and missing stats." },
      ],
    },
    { type: "note", title: "Check gameCount first", text: "Minshew missed only Week 4, so `didNotPlay` here is a single game. It shows what happened, not why." },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "The week is outside 1 to 18, `season` or `week` is missing, or the `without` player wasn’t a teammate in those games."],
        ["404", "No player has that ID, or the ID in `without`."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
