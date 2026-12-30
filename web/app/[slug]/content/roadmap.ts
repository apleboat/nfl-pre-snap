import type { Page } from "../../docs/content/types";

export default {
  title: "Roadmap",
  lead: "This page lists what PRESNAP includes in v1, what we plan to build next, and what we do not plan to build. Planned features are not available yet. We may change priorities, and planned items do not have release dates.",
  blocks: [
    { type: "section", title: "Shipped in v1" },
    {
      type: "list",
      items: [
        "**Ten stable API endpoints** at `https://api.presnap.dev/api/v1`, with one consistent error format based on RFC 9457.",
        "**Pregame cutoff.** Set `beforeWeek` to calculate research from earlier regular-season games in the same season. Player stats also support `fullSeason=true` for a full-season view.",
        "**Sample sizes and warnings.** Research responses show how many games were used and warn about small samples, missing data and other limitations.",
        "**Free Starter API keys.** [Get a free API key] with your email address, for 5,000 requests a month and 60 a minute during early launch.",
        "**Self-hosting with Docker.** Run the AGPL-3.0 server on your own infrastructure.",
        "**Automated post-game refreshes.** The hosted API automatically imports new and corrected data on a schedule after games.",
      ],
    },
    {
      type: "table", plain: true,
      columns: ["Endpoint", "Description"],
      widths: [180],
      rows: [
        ["Player search", "Find players by name and get their player IDs."],
        ["Seasons", "List the seasons that have player statistics."],
        ["Season players", "List the players for a season."],
        ["Player stats", "Get a player’s game log, totals and trends, including receiving, rushing and passing statistics."],
        ["Team defense", "See the yards and other statistics a defense allowed."],
        ["Player matchup", "Combine a player’s research with the defense the player is facing."],
        ["Teammate absence", "Compare a player’s games with and without a teammate."],
        ["Similar matchups", "Find earlier games in which similar players faced the same defense."],
        ["Season replay", "Get a player’s pregame matchup research for each week of a season."],
        ["Signals", "Find changes in player usage and in passing connections between quarterbacks and receivers."],
      ],
    },
    { type: "section", title: "Planned next" },
    {
      type: "list",
      items: [
        "**Defender stats in the playground.** Chart tackles, sacks and interceptions by week. The API already returns these numbers.",
        "**12-zone field target grid.** Show where passes were targeted, based on pass location and air yards.",
        "**Hosted MCP server.** Connect AI assistants to PRESNAP research tools.",
        "**Automated weekly pregame snapshots.** Save research automatically each week. Each result will be labeled as saved before kickoff or reconstructed later.",
        "**Paid plans.** Builder ($9/month) and Pro ($24/month), with higher limits and commercial use. Email [support@presnap.dev] for early access.",
      ],
    },
    { type: "section", title: "Not planned" },
    {
      type: "list",
      items: [
        "Live in-game scores.",
        "Live betting odds.",
        "Betting picks or betting recommendations.",
        "Fantasy league sync.",
      ],
    },
    { type: "text", text: "Have a suggestion? Open an [issue on GitHub]." },
  ],
} satisfies Page;
