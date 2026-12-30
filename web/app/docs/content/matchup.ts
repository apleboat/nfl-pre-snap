import { seasons, weeks } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Matchup",
  lead: "A player and the defense they are about to face, both stopped at the same week.",
  api: {
    path: "/players/{playerId}/matchup",
    fields: [
      { name: "playerId", value: "00-0036963" },
      { name: "season", value: "2025", options: seasons },
      { name: "week", value: "10", options: weeks },
      { name: "without", placeholder: "None" },
      { name: "includeActual", toggle: true },
    ],
    example: `{
  "playerName": "Amon-Ra St. Brown",
  "season": 2025,
  "week": 10,
  "status": "SCHEDULED",
  "message": "DET faces WAS in week 10.",
  "opponent": {
    "team": "WAS",
    "gameId": "2025_10_DET_WAS",
    "venue": "AWAY", …
  },
  "player": {
    "sampleSize": 8,
    "totals": { "yardsPerGame": 79.4, … }, …
  },
  "defense": {
    "team": "WAS",
    "sampleSize": 9,
    "passingYardsAllowed": {
      "perGame": 268.6, …
    },
    "rushingYardsAllowed": {
      "perGame": 124.8, …
    }, …
  }, …
}`,
  },
  blocks: [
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
        { name: "season", type: "integer", rule: "Required", text: "The regular season to read." },
        { name: "week", type: "integer", rule: "Required", text: "The week to research, 1 to 18. Only earlier games are used." },
        { name: "without", type: "string", rule: "Optional", text: "A teammate’s player ID. Adds a comparison of games with and without them." },
        { name: "includeActual", type: "boolean", rule: "Default false", text: "Adds what happened that week in a separate `actual` section." },
      ],
    },
    { type: "section", title: "Response", text: "[Objects] lists every field." },
    {
      type: "fields",
      fields: [
        { name: "status", type: "string", text: "`SCHEDULED`, `BYE` or `TEAM_UNKNOWN`. Check it before you read `opponent`." },
        { name: "opponent", type: "Opponent or null", text: "Who they play, when and where. Never the score." },
        { name: "player", type: "ReceivingLog", text: "The same object as [Player stats]." },
        { name: "defense", type: "DefenseLog or null", text: "Passing yards, rushing yards and points allowed in earlier games." },
        { name: "similarMatchups", type: "SimilarMatchups or null", text: "How players in a similar role did against this defense." },
        { name: "warnings", type: "string[]", text: "Notes about a sample start with `Player:` or `Defense:`. Notes about the player’s team have no label." },
      ],
    },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "The week is outside 1 to 18, `season` or `week` is missing, or the `without` player wasn’t a teammate in those games."],
        ["404", "No player has that ID, or the ID in `without`, or that season has no such week."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
