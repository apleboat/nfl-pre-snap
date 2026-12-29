import type { Page } from "./types";

export default {
  title: "Data model",
  lead: "Players, seasons, weeks and games fit together the same way in every response.",
  blocks: [
    { type: "section", title: "Player IDs", text: "PRESNAP uses the GSIS ID, the same one nflverse calls `gsis_id`. It looks like `00-0036963` and never changes, even after a trade. Names repeat, so store the ID." },
    { type: "section", title: "Seasons and weeks", text: "A season is named after the year it starts. The 2025 season ends in early 2026." },
    {
      type: "table", plain: true,
      columns: ["Rule", "Detail"],
      widths: [220],
      rows: [
        ["Weeks", "1 to 18. Seasons before 2021 have 17."],
        ["Games", "Regular season only"],
        ["Byes", "A bye is a week without a game, so it has no entry"],
      ],
    },
    { type: "section", title: "Game IDs", text: "An ID tells you the season, the week, the away team and the home team." },
    { type: "code", title: "Game ID", code: "2025_10_DET_WAS" },
    { type: "section", title: "Team codes", text: "Two or three capital letters, such as `DET` or `KC`. The Rams are `LA`. A player’s `team` in search is his latest one. Each game keeps the team he played for that day." },
    { type: "section", title: "How the objects nest", text: "A stats request returns one `ReceivingLog`. Everything else sits inside it." },
    { type: "code", title: "ReceivingLog", code: `ReceivingLog
├─ playerId, playerName, position
├─ season, cutoffWeek, sampleSize
├─ totals          SeasonTotals
├─ games[]         Game, one per appearance
├─ trends
│  ├─ season       Window
│  ├─ last3        Window
│  └─ last5        Window
│     └─ receiving, rushing, passing
├─ signals[]       Signal
└─ warnings[], caveats[]` },
    { type: "text", text: "[Matchup] wraps a `ReceivingLog` for the player and a `DefenseLog` for the team he faces. [Objects] lists every field." },
  ],
} satisfies Page;
