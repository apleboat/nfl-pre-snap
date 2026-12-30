import type { Page } from "./types";

export default {
  title: "Search players",
  lead: "Find a player by any part of their name and get the ID every other request needs.",
  api: {
    path: "/players",
    fields: [
      { name: "name", value: "amon ra" },
    ],
    example: `[
  {
    "playerId": "00-0036963",
    "name": "Amon-Ra St. Brown",
    "position": "WR",
    "team": "DET",
    "receivingLogUrl":
      "/api/v1/players/00-0036963/receiving"
  }
]`,
  },
  blocks: [
    { type: "section", title: "Query" },
    {
      type: "fields",
      fields: [
        { name: "name", type: "string", rule: "Optional", text: "Part of a name. Capitals, accents and punctuation are ignored, so `jamarr` finds Ja’Marr. Leave it out to list every player." },
      ],
    },
    { type: "section", title: "Response", text: "A list of players in alphabetical order. No match returns `200 OK` with an empty list, `[]`." },
    {
      type: "fields",
      fields: [
        { name: "playerId", type: "string", text: "The GSIS ID to use in other requests." },
        { name: "name", type: "string", text: "Full name." },
        { name: "position", type: "string or null", text: "Such as `QB`, `RB`, `WR` or `TE`." },
        { name: "team", type: "string or null", text: "The latest team on record." },
        { name: "receivingLogUrl", type: "string", text: "A ready-made path to [Player stats]." },
      ],
    },
    { type: "section", title: "Errors" },
    {
      type: "table",
      columns: ["Status", "When it happens"],
      widths: [90],
      rows: [
        ["429", "You passed the [rate limit]."],
      ],
    },
  ],
} satisfies Page;
