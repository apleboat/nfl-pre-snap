import type { Page } from "./types";

export default {
  title: "Quickstart",
  lead: "Make your first request in a few minutes. All you need is an API key.",
  blocks: [
    { type: "section", title: "Before you start", text: "[Get a free API key] with your email address. Then save it in the terminal you will use. [Authentication] explains how keys work." },
    { type: "code", title: "Terminal", code: `export PRESNAP_KEY="ps_live_your_key"` },
    { type: "section", title: "1. Find a player", text: "Search by any part of a name. Capitals, accents and punctuation don’t matter, so `amon ra` finds Amon-Ra. Use enough of the name, because `amon` alone also finds every Damon." },
    { type: "request", path: "/players?name=amon%20ra" },
    { type: "code", status: "200 OK", code: `[
  {
    "playerId": "00-0036963",
    "name": "Amon-Ra St. Brown",
    "position": "WR",
    "team": "DET",
    "receivingLogUrl": "/api/v1/players/00-0036963/stats"
  }
]` },
    { type: "section", title: "2. Get the receiving log", text: "Use the `playerId` from step 1, and add `fullSeason=true` for every game. You get his season totals and one entry per game." },
    { type: "request", path: "/players/00-0036963/stats?season=2025&fullSeason=true" },
    { type: "section", title: "3. Get trends before Week 6", text: "Add `beforeWeek` to stop the clock. The answer now uses Weeks 1 to 5 only." },
    { type: "request", path: "/players/00-0036963/stats?season=2025&beforeWeek=6" },
    { type: "code", status: "200 OK", code: `{
  "playerName": "Amon-Ra St. Brown",
  "cutoffWeek": 6,
  "sampleSize": 5,
  "trends": {
    "season": { "receiving": { "yards": 407, "yardsPerGame": 81.4, … }, … },
    "last3":  { "receiving": { "yards": 247, "yardsPerGame": 82.3, … }, … },
    "last5":  { "receiving": { "yards": 407, "yardsPerGame": 81.4, … }, … }
  }, …
}` },
    { type: "note", title: "He had 45 yards in Week 6", text: "You won’t find that number in this response. [Pregame cutoff] explains why." },
    { type: "section", title: "All three in one file", text: "The language you pick stays selected on every page." },
    { type: "code", code: {
      curl: `BASE="https://api.presnap.dev/api/v1"
KEY="X-API-Key: $PRESNAP_KEY"

curl -H "$KEY" "$BASE/players?name=amon%20ra"
# The answer has his playerId, 00-0036963

curl -H "$KEY" "$BASE/players/00-0036963/stats?season=2025&fullSeason=true"
curl -H "$KEY" "$BASE/players/00-0036963/stats?season=2025&beforeWeek=6"`,
      TypeScript: `const base = "https://api.presnap.dev/api/v1";
const headers = { "X-API-Key": process.env.PRESNAP_KEY! };
const get = (path: string) => fetch(base + path, { headers }).then((r) => r.json());

const [player] = await get("/players?name=amon%20ra");
const id = player.playerId;

const log = await get(\`/players/\${id}/stats?season=2025&fullSeason=true\`);
const before = await get(\`/players/\${id}/stats?season=2025&beforeWeek=6\`);

console.log(log.totals.receivingYards); // 1401
console.log(before.trends.last3.receiving.yardsPerGame); // 82.3`,
      Python: `import os, requests

base = "https://api.presnap.dev/api/v1"
headers = {"X-API-Key": os.environ["PRESNAP_KEY"]}

def get(path):
    return requests.get(base + path, headers=headers).json()

player = get("/players?name=amon%20ra")[0]
id = player["playerId"]

log = get(f"/players/{id}/stats?season=2025&fullSeason=true")
before = get(f"/players/{id}/stats?season=2025&beforeWeek=6")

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
