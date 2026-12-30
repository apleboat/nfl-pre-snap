import type { Page } from "./types";

export default {
  title: "Seasons",
  lead: "The seasons you can query, and the week being played now.",
  api: {
    path: "/seasons",
    fields: [],
    example: `[
  2026,
  2025,
  2024,
  2023, …
  1999
]`,
  },
  blocks: [
    { type: "section", title: "Response", text: "A list of years, newest first. It takes no parameters.\n\nOlder seasons have fewer stats. Snap counts start in 2013, and [Coverage and freshness] lists the rest." },
    { type: "section", title: "Current week", text: "A second request returns the season and week to use right now." },
    { type: "endpoint", path: "/seasons/current" },
    { type: "code", status: "200 OK", code: `{
  "season": 2026,
  "week": 17
}` },
    {
      type: "fields",
      fields: [
        { name: "season", type: "integer or null", text: "The season being played." },
        { name: "week", type: "integer or null", text: "The week of the next regular-season game. It moves on the day after a week’s last game, in US Eastern time." },
      ],
    },
    { type: "section", title: "Between seasons", text: "Both fields are `null` when no regular-season game is due in the next 7 days." },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [["429", "You passed the [rate limit]."]],
    },
  ],
} satisfies Page;
