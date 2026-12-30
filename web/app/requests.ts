export const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

export const requests = [
  {
    label: "Player search",
    path: "/api/players?name=amon%20ra",
    title: "Find a player",
    detail: "Search by full or partial name.",
    endpoint: "/api/players",
    description: "Search for players by name",
    docs: "/docs/api/search-players",
  },
  {
    label: "Receiving log",
    path: "/api/players/00-0036963/receiving",
    title: "Get the receiving log",
    detail: "Use the receivingLogUrl from the result.",
    endpoint: "/api/players/{playerId}/receiving",
    description: "Get season totals and weekly stats",
    docs: "/docs/api/player-stats",
  },
];

/** Where the logo links. Change this when the homepage moves to "/". */
export const homePath = "/dev";
export const githubUrl = "https://github.com/ryukk15/nfl-pre-snap";

/** The homepage API reference. Rows without their own docs page open the start of the docs. */
export const endpointGroups = [
  {
    name: "Players",
    about: "Who they are and how they’ve played",
    endpoints: [
      { path: "/api/players", text: "Search by name", docs: "/docs/api/search-players" },
      { path: "/api/players/{playerId}/stats", text: "Season totals, last 3 and last 5 games", docs: "/docs/api/player-stats" },
    ],
  },
  {
    name: "Research",
    about: "What you could have known before a week",
    endpoints: [
      { path: "/api/players/{playerId}/matchup", text: "A player and the defense they face", docs: "/docs/api/matchup" },
      { path: "/api/teams/{team}/defense", text: "What a defense allowed in earlier games", docs: "/docs" },
      { path: "/api/players/{playerId}/similar-matchups", text: "How similar players did against that defense", docs: "/docs" },
      { path: "/api/players/{playerId}/teammate-absence", text: "Games with and without a teammate", docs: "/docs" },
      { path: "/api/players/{playerId}/replay", text: "A full season, one week at a time", docs: "/docs" },
    ],
  },
  {
    name: "Discovery",
    about: "Where to look first",
    endpoints: [
      { path: "/api/signals", text: "Players whose role changed recently", docs: "/docs" },
      { path: "/api/seasons", text: "Seasons you can query", docs: "/docs" },
      { path: "/api/seasons/{season}/players", text: "Everyone listed in a season", docs: "/docs" },
    ],
  },
];
