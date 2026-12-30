export const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
/** The hosted API, as every code sample shows it. */
export const publicApi = "https://api.presnap.dev";

/** Where a request such as "/api/v1/seasons" goes. shortcut: the engine still answers under /api, so drop the replace once it serves /api/v1. */
export const liveUrl = (path: string) => `${apiUrl}${path.replace("/api/v1/", "/api/")}`;

export const requests = [
  {
    label: "Player search",
    path: "/api/v1/players?name=amon%20ra",
    title: "Find a player",
    detail: "Search by full or partial name.",
    endpoint: "/api/v1/players",
    description: "Search for players by name",
    docs: "/docs/api/search-players",
  },
  {
    label: "Receiving log",
    path: "/api/v1/players/00-0036963/receiving",
    title: "Get the receiving log",
    detail: "Use the receivingLogUrl from the result.",
    endpoint: "/api/v1/players/{playerId}/receiving",
    description: "Get season totals and weekly stats",
    docs: "/docs/api/player-stats",
  },
];

/** Where the logo links. Change this when the homepage moves to "/". */
export const homePath = "/dev";
export const githubUrl = "https://github.com/apleboat/nfl-pre-snap";

/** The homepage API reference. */
export const endpointGroups = [
  {
    name: "Players",
    about: "Who they are and how they’ve played",
    endpoints: [
      { path: "/api/v1/players", text: "Search by name", docs: "/docs/api/search-players" },
      { path: "/api/v1/players/{playerId}/stats", text: "Season totals, last 3 and last 5 games", docs: "/docs/api/player-stats" },
    ],
  },
  {
    name: "Research",
    about: "What you could have known before a week",
    endpoints: [
      { path: "/api/v1/players/{playerId}/matchup", text: "A player and the defense they face", docs: "/docs/api/matchup" },
      { path: "/api/v1/teams/{team}/defense", text: "What a defense allowed in earlier games", docs: "/docs/api/team-defense" },
      { path: "/api/v1/players/{playerId}/similar-matchups", text: "How similar players did against that defense", docs: "/docs/api/similar-matchups" },
      { path: "/api/v1/players/{playerId}/teammate-absence", text: "Games with and without a teammate", docs: "/docs/api/teammate-absence" },
      { path: "/api/v1/players/{playerId}/replay", text: "A full season, one week at a time", docs: "/docs/api/season-replay" },
    ],
  },
  {
    name: "Discovery",
    about: "Where to look first",
    endpoints: [
      { path: "/api/v1/signals", text: "Players whose role changed recently", docs: "/docs/api/weekly-signals" },
      { path: "/api/v1/seasons", text: "Seasons you can query", docs: "/docs/api/seasons" },
      { path: "/api/v1/seasons/{season}/players", text: "Everyone listed in a season", docs: "/docs/api/season-players" },
    ],
  },
];
