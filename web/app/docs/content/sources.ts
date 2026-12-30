import type { Page } from "./types";

export default {
  title: "Sources and licenses",
  lead: "PRESNAP is built on nflverse, a set of open NFL datasets kept up by volunteers. Thank you to everyone who works on it.",
  blocks: [
    { type: "section", title: "Where each number comes from" },
    {
      type: "table", plain: true,
      columns: ["Data", "Used for", "License"],
      widths: [230, 300],
      rows: [
        ["Player and team stats", "Box scores, totals and trends", "[CC BY 4.0]"],
        ["Schedules", "Opponents, byes and results. Maintained by Lee Sharpe.", "[CC BY 4.0]"],
        ["Players and rosters", "Names, positions, teams and IDs", "[CC BY 4.0]"],
        ["Snap counts", "Playing time. Collected by Pro Football Reference.", "[CC BY 4.0]"],
        ["Play by play", "Targets from each quarterback", "[CC BY 4.0]"],
      ],
    },
    { type: "text", text: "These are the licenses nflverse gives for its files. The original data belongs to its owners and may have its own terms. PRESNAP filters the data by season and week, then works out the totals, trends and comparisons. nflverse doesn’t make or review those changes. [Data credits] has the full terms." },
    { type: "section", title: "Give credit", text: "If you publish something made with PRESNAP, credit nflverse and the original providers, link to the license and say if you changed the data. You can copy this line." },
    { type: "code", title: "Credit line", code: `Data from nflverse; snap counts from Pro Football Reference via nflverse;
schedules maintained by Lee Sharpe via nflverse. Licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Transformed and aggregated by PRESNAP.` },
    { type: "section", title: "Code licenses", text: "The code has its own licenses. They don’t cover the data." },
    {
      type: "table", plain: true,
      columns: ["Code", "License"],
      widths: [230],
      rows: [
        ["Server", "[AGPL-3.0]"],
        ["Code samples and SDKs", "[MIT]"],
      ],
    },
    { type: "section", title: "Report a data or credit problem", text: "Email [support@presnap.dev] or open an issue on [GitHub]. Include the page or request, the player or game, and what looks wrong." },
    { type: "section", title: "Not affiliated with the NFL", text: "PRESNAP is not affiliated with, endorsed by or sponsored by the NFL, its teams or nflverse. Player and team names are used only to identify them. Trademarks belong to their owners." },
  ],
} satisfies Page;
