import { seasons, teamCodes, weeks } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Weekly signals",
  lead: "Players whose role changed in their last 3 games, biggest change first.",
  api: {
    path: "/signals",
    fields: [
      { name: "season", value: "2025", options: seasons },
      { name: "week", value: "13", options: weeks },
      { name: "team", options: ["Any", ...teamCodes] },
      { name: "position", value: "WR", options: ["Any", "QB", "RB", "FB", "WR", "TE"] },
      { name: "connectionsOnly", toggle: true },
      { name: "includeActual", toggle: true },
      { name: "page", value: "0" },
      { name: "size", value: "20" },
    ],
    example: `{
  "page": 0,
  "size": 20,
  "total": 50,
  "status": "Weekly signals",
  "items": [
    {
      "playerId": "00-0038559",
      "playerName": "Michael Wilson",
      "team": "ARI",
      "position": "WR",
      "signals": [
        {
          "metric": "targets",
          "direction": "up",
          "recentAverage": 13.3,
          "earlierAverage": 3.9,
          "change": 9.5,
          "minimumChange": 3,
          "recentWeeks": [10, 11, 12],
          "recentValues": [7, 18, 15], …
        }, …
      ],
      "teammates": [ … ],
      "strength": 3.152777777777778, …
    }, …
  ]
}`,
  },
  blocks: [
    { type: "section", title: "Query" },
    {
      type: "fields",
      fields: [
        { name: "season", type: "integer", rule: "Required", text: "The regular season to read." },
        { name: "week", type: "integer", rule: "Required", text: "The week to research, 1 to 18. Signals start at Week 9." },
        { name: "team", type: "string", rule: "Optional", text: "Only this team, such as `DET`. Use capitals." },
        { name: "position", type: "string", rule: "Optional", text: "Only this position: `QB`, `RB`, `FB`, `WR` or `TE`." },
        { name: "connectionsOnly", type: "boolean", rule: "Default false", text: "Only players whose targets from one passer changed." },
        { name: "includeActual", type: "boolean", rule: "Default false", text: "Adds what each player did that week in a separate `actual` section." },
        { name: "page", type: "integer", rule: "Default 0", text: "The page to read. The first page is 0." },
        { name: "size", type: "integer", rule: "Default 20", text: "Players on each page, 1 to 100." },
      ],
    },
    { type: "section", title: "What counts as a change", text: "The last 3 games are compared with the earlier games of the season, and there have to be at least 3 of those. The average has to move by at least this much." },
    {
      type: "table",
      columns: ["Position", "Smallest change"],
      widths: [130],
      rows: [
        ["QB", "8 passing attempts, 3 carries or 20 points of snap share"],
        ["RB, FB", "5 carries, 3 targets, 7 points of target share or 20 points of snap share"],
        ["WR, TE", "3 targets, 7 points of target share or 20 points of snap share"],
        ["Connection", "7 targets a game from one passer to one receiver, with at least 24 in total"],
      ],
    },
    { type: "section", title: "Response", text: "[Objects] lists the fields of a `Signal` and a `Connection`." },
    {
      type: "fields",
      fields: [
        { name: "total", type: "integer", text: "How many players matched, on all pages." },
        { name: "status", type: "string", text: "`Weekly signals` when there are players to show. Otherwise, why there are none." },
        { name: "items[].signals", type: "Signal[]", text: "What changed, with both averages and the last 3 values." },
        { name: "items[].connections", type: "Connection[]", text: "Passer and receiver pairs whose targets changed." },
        { name: "items[].teammates", type: "object[]", text: "Up to 3 teammates whose role changed over the same games." },
        { name: "items[].absences", type: "object[]", text: "Regular teammates who missed all of the last 3 games." },
        { name: "items[].strength", type: "number", text: "The biggest change divided by the smallest that counts. The list is sorted by it." },
      ],
    },
    { type: "section", title: "Before Week 9", text: "The request still returns `200 OK`, with no `items` and the `status` “Signals start at Week 9.”" },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "The week is outside 1 to 18, `season` or `week` is missing, `page` is below 0, or `size` is outside 1 to 100."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
