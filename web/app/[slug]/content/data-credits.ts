import type { Page } from "../../docs/content/types";

export default {
  title: "Data credits",
  lead: "Where PRESNAP’s data comes from, which license covers it and how to credit it.",
  blocks: [
    { type: "section", title: "Data source", text: "PRESNAP data comes from [nflverse]. Most nflverse data is available under the Creative Commons Attribution 4.0 International license ([CC BY 4.0]). This license allows commercial and noncommercial use if you give appropriate credit, link to the license and indicate any changes.\n\nPRESNAP transforms and aggregates the source data into pregame research responses. We import the data with `nflreadpy`, store it in PostgreSQL, filter it by season and week, and calculate statistics, trends, comparisons and signals. These changes are made by PRESNAP. They are not made or reviewed by nflverse." },
    { type: "section", title: "Datasets used" },
    {
      type: "table", plain: true,
      columns: ["Dataset", "Original source", "License", "How PRESNAP uses it"],
      widths: [160, 190, 90],
      rows: [
        ["Players", "nflverse players directory, which combines several ID sources", "[CC BY 4.0]", "Identifies players."],
        ["Weekly player statistics", "nflverse", "[CC BY 4.0]", "Player game logs, totals and trends."],
        ["Weekly team statistics", "nflverse", "[CC BY 4.0]", "Defensive passing and rushing statistics."],
        ["Play-by-play", "nflverse", "[CC BY 4.0]", "Passing connections between quarterbacks and receivers."],
        ["Schedules", "Maintained by Lee Sharpe, via nflverse", "[CC BY 4.0]", "Seasons, game dates, opponents and results."],
        ["Snap counts", "Pro Football Reference (PFR), via nflverse", "[CC BY 4.0]", "Player appearances and teammates."],
        ["Rosters and weekly rosters", "nflverse", "[CC BY 4.0]", "Season and team assignments."],
      ],
    },
    { type: "text", text: "Where a dataset above has no separate license, it is listed under nflverse’s general CC BY 4.0 statement. See [nflverse data and licensing] for nflverse’s current terms." },
    { type: "section", title: "How to credit PRESNAP data", text: "If you publish data or results from PRESNAP, credit nflverse and any original provider involved, include a link to the license, and say if you changed the data. You can use this attribution:" },
    { type: "code", title: "Credit line", code: `Data from nflverse; snap counts from Pro Football Reference via nflverse;
schedules maintained by Lee Sharpe via nflverse. Licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Transformed and aggregated by PRESNAP.` },
    { type: "text", text: "Do not suggest that nflverse, an original provider, the NFL or an NFL team endorses you or your application." },
    { type: "section", title: "Code license and data licenses", text: "The licenses for PRESNAP’s code are separate from the licenses for the data." },
    {
      type: "table", plain: true,
      columns: ["Material", "License"],
      widths: [280],
      rows: [
        ["PRESNAP server code", "[GNU Affero General Public License v3.0 (AGPL-3.0)]"],
        ["PRESNAP code samples and SDKs", "[MIT License]"],
        ["Third-party data served by PRESNAP", "The license listed for each dataset above, mainly [CC BY 4.0]"],
      ],
    },
    { type: "text", text: "The AGPL-3.0 and MIT licenses do not apply to the underlying data. If you self-host PRESNAP or redistribute its data, you must follow the data licenses. The `nflreadpy` loader is a separate project licensed under MIT." },
    { type: "section", title: "Accuracy and coverage", text: "nflverse and its providers make their data available without warranty. PRESNAP also provides its data without a guarantee of accuracy or completeness. Coverage varies by season. For example, snap counts start in 2013. nflverse may correct statistics after games, and PRESNAP includes those corrections when it next imports the data." },
    { type: "section", title: "Non-affiliation and trademarks", text: "PRESNAP is not affiliated with, endorsed by, or sponsored by the National Football League (NFL), any NFL club, or nflverse.\n\nNFL, NFL team names, and other names and marks belong to their respective owners. PRESNAP uses player and team names solely to identify them in research data. PRESNAP does not use NFL logos, NFL team logos or player photos. The Creative Commons licenses for the data do not grant rights to use these trademarks." },
    { type: "section", title: "Report an attribution or data concern", text: "If you believe PRESNAP is missing or has incorrect attribution, has inaccurate data, or uses data it should not use, contact [support@presnap.dev]. Include the page or API request, the dataset or record involved, and a description of the concern.\n\nYou can also report a general data error through [GitHub] issues." },
  ],
} satisfies Page;
