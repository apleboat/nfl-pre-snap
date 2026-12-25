export const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

export const requests = [
  {
    label: "Player search",
    path: "/api/players?name=amon",
    title: "Find a player",
    detail: "Search by full or partial name.",
    endpoint: "/api/players",
    description: "Search for players by name",
    docs: "/docs#player-search",
  },
  {
    label: "Receiving log",
    path: "/api/players/00-0036963/receiving",
    title: "Get the receiving log",
    detail: "Use the receivingLogUrl from the result.",
    endpoint: "/api/players/{playerId}/receiving",
    description: "Get season totals and weekly stats",
    docs: "/docs#receiving-log",
  },
];
