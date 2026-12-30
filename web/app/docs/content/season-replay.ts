import { seasons } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Season replay",
  lead: "A full season in one request. Each week uses only the games played before it.",
  api: {
    path: "/players/{playerId}/replay",
    fields: [
      { name: "playerId", value: "00-0036963" },
      { name: "season", value: "2025", options: seasons },
      { name: "includeActual", value: "true", toggle: true },
    ],
    example: `{
  "playerId": "00-0036963",
  "season": 2025,
  "weeks": [
    …
    {
      "week": 10,
      "status": "SCHEDULED",
      "opponent": { "team": "WAS", … },
      "player": {
        "sampleSize": 8,
        "totals": { "yardsPerGame": 79.4, … }, …
      },
      "defense": {
        "passingYardsAllowed": {
          "perGame": 268.6, …
        }, …
      },
      "actual": {
        "status": "PLAYED",
        "game": { "receivingYards": 58, … }, …
      }, …
    }, …
  ]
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
        { name: "season", type: "integer", rule: "Required", text: "The regular season to replay." },
        { name: "includeActual", type: "boolean", rule: "Default false", text: "Adds what happened to every week, in a separate `actual` section." },
      ],
    },
    { type: "section", title: "Response", text: "`weeks` has one [Matchup] for every week on the schedule, in order. These are the fields to read first." },
    {
      type: "fields",
      fields: [
        { name: "week", type: "integer", text: "The week this entry stops at." },
        { name: "status", type: "string", text: "`SCHEDULED`, `BYE` or `TEAM_UNKNOWN`. A bye keeps its place in the list." },
        { name: "player", type: "ReceivingLog", text: "The player’s games before that week. Week 1 has none." },
        { name: "defense", type: "DefenseLog or null", text: "What the opponent had allowed before that week." },
        { name: "actual", type: "ActualResult", text: "The result, only with `includeActual=true`. For a game still to come, its `status` is `NOT_PLAYED_YET`." },
      ],
    },
    { type: "note", title: "This is a large response", text: "A full season with results is about 800 KB. Save it if you need it more than once. [Backtest your research] shows what to do with it." },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "`season` is missing."],
        ["404", "No player has that ID, or there is no schedule for that season."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
