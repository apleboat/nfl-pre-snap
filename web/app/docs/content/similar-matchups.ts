import { seasons, weeks } from "./seasons";
import type { Page } from "./types";

export default {
  title: "Similar matchups",
  lead: "How players with a similar workload did against the defense this player is about to face.",
  api: {
    path: "/players/{playerId}/similar-matchups",
    fields: [
      { name: "playerId", value: "00-0036963" },
      { name: "season", value: "2025", options: seasons },
      { name: "week", value: "13", options: weeks },
      { name: "includeActual", toggle: true },
    ],
    example: `{
  "playerName": "Amon-Ra St. Brown",
  "season": 2025,
  "week": 13,
  "status": "SCHEDULED",
  "opponent": { "team": "GB", … },
  "similarMatchups": {
    "position": "WR",
    "defense": "GB",
    "limits": {
      "targets": 3,
      "targetShare": 0.07,
      "offenseSnapShare": 0.2
    },
    "playerCount": 6,
    "gameCount": 6,
    "games": [
      {
        "playerName": "Justin Jefferson",
        "team": "MIN",
        "week": 12,
        "distance": 0.340909091,
        "stats": {
          "receivingYards": {
            "value": 48,
            "prior": { "count": 10, "value": 74.7 },
            "difference": -26.700000000000003
          }, …
        }, …
      }, …
    ],
    "summary": {
      "receivingYards": {
        "games": 6,
        "gameAverage": 51,
        "priorAverage": 67.27142857142857,
        "difference": -16.271428571428572
      }, …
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
        { name: "includeActual", type: "boolean", rule: "Default false", text: "Adds what happened that week in a separate `actual` section." },
      ],
    },
    { type: "section", title: "How players are matched", text: "Two players match when their averages before the game are this close. Every limit has to hold, and both need at least 3 earlier games. You get the 8 closest games." },
    {
      type: "table",
      columns: ["Position", "Largest gap allowed"],
      widths: [130],
      rows: [
        ["QB", "8 passing attempts, 3 carries and 20 points of snap share"],
        ["RB, FB", "5 carries, 3 targets, 7 points of target share and 20 points of snap share"],
        ["WR, TE", "3 targets, 7 points of target share and 20 points of snap share"],
      ],
    },
    { type: "section", title: "Response", text: "These fields are inside `similarMatchups`. It is `null` on a bye. [Objects] lists every field." },
    {
      type: "fields",
      fields: [
        { name: "playerCount", type: "integer", text: "How many players matched. Below 3, `warnings` calls it a small sample." },
        { name: "games", type: "object[]", text: "One entry per game against this defense, closest match first. `distance` runs from 0, the same role, to 1, right at a limit." },
        { name: "summary", type: "object", text: "For each stat, the average in those games next to the average those players had before them." },
        { name: "selectedRole", type: "object", text: "The workload of the player you asked about." },
        { name: "warnings", type: "string[]", text: "Notes on small samples and missing workload data." },
      ],
    },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["400", "The week is outside 1 to 18, or `season` or `week` is missing."],
        ["404", "No player has that ID, or that season has no such week."],
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
