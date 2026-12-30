import { seasons, weeks } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Players in a season",
  lead: "Everyone listed in a season, with their position and team that year.",
  api: {
    path: "/seasons/{season}/players",
    fields: [
      { name: "season", value: "2025", options: seasons },
      { name: "playerId", placeholder: "None" },
      { name: "week", options: ["Any", ...weeks] },
    ],
    example: `[
  {
    "playerId": "00-0022942",
    "playerName": "Philip Rivers",
    "position": "QB",
    "team": "IND"
  },
  {
    "playerId": "00-0023459",
    "playerName": "Aaron Rodgers",
    "position": "QB",
    "team": "PIT"
  }, …
]`,
  },
  blocks: [
    { type: "section", title: "Path" },
    {
      type: "fields",
      fields: [
        { name: "season", type: "integer", rule: "Required", text: "The season to list. [Seasons] has the choices." },
      ],
    },
    { type: "section", title: "Query" },
    {
      type: "fields",
      fields: [
        { name: "playerId", type: "string", rule: "Optional", text: "Returns only this player, still inside a list." },
        { name: "week", type: "integer", rule: "Optional", text: "Gives the player’s team going into this week. Only works with `playerId`." },
      ],
    },
    { type: "section", title: "Response", text: "The whole list comes in one answer. 2025 has more than 3,000 players. A season with no data returns `200 OK` with an empty list, `[]`." },
    {
      type: "fields",
      fields: [
        { name: "playerId", type: "string", text: "The GSIS ID to use in other requests." },
        { name: "playerName", type: "string", text: "Full name that season." },
        { name: "position", type: "string or null", text: "Such as `QB`, `RB`, `WR` or `TE`." },
        { name: "team", type: "string or null", text: "The last team that season, or the team going into `week`." },
      ],
    },
    { type: "section", title: "A player who changed teams", text: "Christian McCaffrey was traded from Carolina to San Francisco during 2022. Send his `playerId` with a `week` to get the right team for that game." },
    { type: "code", title: "/seasons/2022/players?playerId=00-0033280&week=5", code: `[{ "playerName": "Christian McCaffrey", "team": "CAR", … }]` },
    { type: "code", title: "/seasons/2022/players?playerId=00-0033280&week=10", code: `[{ "playerName": "Christian McCaffrey", "team": "SF", … }]` },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "`season` or `week` isn’t a number."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
