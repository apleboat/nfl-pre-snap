import type { Page } from "./types";

export default {
  title: "Changelog",
  lead: "What changed in the API, newest first. Anything that could break your code is marked.",
  blocks: [
    {
      type: "changes",
      date: "December 31, 2026",
      items: [
        { tag: "New", title: "Version 1", text: "The hosted API is at `https://api.presnap.dev/api/v1`. Requests need a key, and your plan sets the limits. [Authentication] and [Rate limits] have the details." },
        { tag: "New", title: "Automatic data updates", text: "New games and stat corrections are imported on a schedule. [Coverage and freshness] says when nflverse publishes them." },
        { tag: "New", title: "Open source", text: "The server code is under [AGPL-3.0] and the code samples are under [MIT]. The data has its own licenses, listed in [Sources and licenses]." },
      ],
    },
    {
      type: "changes",
      date: "December 29, 2026",
      items: [
        { tag: "New", title: "Teammate absence", text: "Compare a player’s games with and without a teammate. Add `without` to a Player stats or Matchup request." },
      ],
    },
    {
      type: "changes",
      date: "December 28, 2026",
      items: [
        { tag: "New", title: "Similar matchups", text: "See how players in a similar role did against the same defense." },
        { tag: "New", title: "Season replay", text: "All 18 weeks in one request, each stopped before its own game." },
        { tag: "New", title: "Weekly signals", text: "Every player whose role changed, biggest change first." },
      ],
    },
    {
      type: "changes",
      date: "December 26, 2026",
      items: [
        { tag: "New", title: "Matchup and team defense", text: "Put a player next to the defense they face." },
        { tag: "New", title: "Actual results", text: "Add `includeActual=true` to see what happened after the cutoff." },
        { tag: "Changed", title: "Seasons back to 1999", text: "Player stats now cover every season nflverse has, up from 2025 only." },
      ],
    },
  ],
} satisfies Page;
