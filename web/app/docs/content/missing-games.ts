import type { Page } from "./types";

export default {
  title: "Missing games",
  lead: "He played and got nothing. He had the week off. There is no data yet. These are three different answers, and PRESNAP keeps them apart.",
  blocks: [
    { type: "section", title: "Three kinds of nothing", text: "All three come from Amon-Ra St. Brown’s 2025 season." },
    {
      type: "figure", name: "missing-games",
      text: "`0` is zero stats: in Week 13 he played 4 snaps and had no yards, and it counts in the average. `bye` is no game: Detroit had Week 8 off, and it is left out of the average. `null` is no sample: before Week 1 nothing has been played, so there is no average.",
    },
    { type: "section", title: "He played and had zero", text: "The game is in the list with a `0`. It counts toward `sampleSize` and pulls the average down." },
    { type: "code", status: "200 OK", code: `{ "week": 13, "targets": 1, "receivingYards": 0, "offenseSnaps": 4, … }` },
    { type: "section", title: "His team had a bye", text: "The week isn’t in `games` at all. Before Week 10 he has 8 games, and the average divides by 8." },
    { type: "code", status: "200 OK", code: `"sampleSize": 8,
"trends": { "last3": { "weeks": [6, 7, 9], … }, … }` },
    { type: "section", title: "There is no sample", text: "A known player with no earlier games is still a successful request. The average is `null` because nothing divided by nothing isn’t zero." },
    { type: "code", status: "200 OK", code: `"sampleSize": 0,
"totals": { "games": 0, "receivingYards": 0, "yardsPerGame": null, … },
"warnings": ["No eligible games. Per-game averages are unavailable."]` },
    { type: "section", title: "Bye or did not play?", text: "Both are absent from `games`. `byeWeeks` lists the byes among the earlier weeks. For the week you asked for, add `includeActual=true` and read `actual.status`." },
    {
      type: "table",
      columns: ["actual.status", "What it means"],
      widths: [240],
      rows: [
        ["PLAYED", "He was in the game"],
        ["DID_NOT_PLAY", "The game is over and he had no snaps"],
        ["BYE", "His team had no game"],
        ["NOT_PLAYED_YET", "The game has no final score"],
        ["PARTICIPATION_UNKNOWN", "The data can’t show whether he played"],
        ["TEAM_UNKNOWN", "No record shows his team that week"],
        ["NO_SUCH_WEEK", "That season has no such week, such as Week 18 before 2021"],
      ],
    },
    { type: "section", title: "When data is missing", text: "Snap counts are the only sign of a player who was on the field without a stat. When a game has no snap count, `offenseSnaps` is `null` and `warnings` says so." },
  ],
} satisfies Page;
