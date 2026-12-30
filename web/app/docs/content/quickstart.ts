import type { Page } from "./types";

export default {
  title: "Quickstart",
  lead: "Make your first request in under a minute. There is nothing to install and no key to create.",
  blocks: [
    { type: "section", title: "1. Find a player", text: "Search by any part of a name. Capitals, accents and punctuation don’t matter, so `amon ra` finds Amon-Ra. Use enough of the name, because `amon` alone also finds every Damon." },
    { type: "request", path: "/players?name=amon%20ra" },
    { type: "code", status: "200 OK", code: `[
  {
    "playerId": "00-0036963",
    "name": "Amon-Ra St. Brown",
    "position": "WR",
    "team": "DET",
    "receivingLogUrl": "/v1/players/00-0036963/receiving"
  }
]` },
    { type: "section", title: "2. Get the receiving log", text: "Use the `playerId` from step 1. You get his season totals and one entry per game." },
    { type: "request", path: "/players/00-0036963/receiving?season=2025" },
    { type: "section", title: "3. Get trends before Week 6", text: "Add `beforeWeek` to stop the clock. The answer now uses Weeks 1 to 5 only." },
    { type: "request", path: "/players/00-0036963/trends?season=2025&beforeWeek=6" },
    { type: "code", status: "200 OK", code: `{
  "playerName": "Amon-Ra St. Brown",
  "cutoffWeek": 6,
  "sampleSize": 5,
  "trends": {
    "season": { "receiving": { "yards": 407, "yardsPerGame": 81.4 }, … },
    "last3":  { "receiving": { "yards": 247, "yardsPerGame": 82.3 }, … },
    "last5":  { "receiving": { "yards": 407, "yardsPerGame": 81.4 }, … }
  }, …
}` },
    { type: "note", title: "He had 45 yards in Week 6", text: "You won’t find that number in this response. [Pregame cutoff] explains why." },
    { type: "section", title: "All three in one file", text: "The language you pick stays selected on every page." },
    { type: "code", code: {
      curl: `BASE="https://api.presnap.dev/v1"

curl "$BASE/players?name=amon%20ra"
# The answer has his playerId, 00-0036963

curl "$BASE/players/00-0036963/receiving?season=2025"
curl "$BASE/players/00-0036963/trends?season=2025&beforeWeek=6"`,
      TypeScript: `const base = "https://api.presnap.dev/v1";
const get = (path: string) => fetch(base + path).then((r) => r.json());

const [player] = await get("/players?name=amon%20ra");
const id = player.playerId;

const log = await get(\`/players/\${id}/receiving?season=2025\`);
const before = await get(\`/players/\${id}/trends?season=2025&beforeWeek=6\`);

console.log(log.totals.receivingYards); // 1401
console.log(before.trends.last3.receiving.yardsPerGame); // 82.3`,
      Python: `import requests

base = "https://api.presnap.dev/v1"

def get(path):
    return requests.get(base + path).json()

player = get("/players?name=amon%20ra")[0]
id = player["playerId"]

log = get(f"/players/{id}/receiving?season=2025")
before = get(f"/players/{id}/trends?season=2025&beforeWeek=6")

print(log["totals"]["receivingYards"])  # 1401
print(before["trends"]["last3"]["receiving"]["yardsPerGame"])  # 82.3`,
    } },
    { type: "section", title: "Where to go next" },
    {
      type: "table", plain: true,
      columns: ["Page", "What you will learn"],
      widths: [240],
      rows: [
        ["[Pregame cutoff]", "What counts as before kickoff"],
        ["[Matchup]", "Compare a player with the defense they face"],
        ["[Chart the last 5 games]", "Turn a response into something people can read"],
      ],
    },
  ],
} satisfies Page;
