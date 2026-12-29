import type { Page } from "./types";

export default {
  title: "Coverage and freshness",
  lead: "Which seasons and positions you can ask about, when new games show up and what is missing.",
  blocks: [
    { type: "section", title: "Seasons", text: "Regular season games. [Seasons] always returns the current list." },
    {
      type: "figure", name: "seasons",
      text: "Player and team box scores cover 1999 to 2026. Snap counts cover 2013 to 2026. The 2026 season is still being played.",
    },
    { type: "section", title: "Positions" },
    {
      type: "table", plain: true,
      columns: ["Feature", "Who it covers"],
      widths: [260],
      rows: [
        ["Search and stats", "Every player in the nflverse player list"],
        ["Signals", "QB, RB, HB, FB, WR and TE"],
        ["Team defense", "All 32 teams"],
      ],
    },
    { type: "section", title: "When new games appear", text: "Games reach PRESNAP in two steps. nflverse publishes them, then we import them." },
    {
      type: "table", plain: true,
      columns: ["Data", "When nflverse publishes it"],
      widths: [260],
      rows: [
        ["Box scores", "After each group of games on game day"],
        ["Snap counts", "Several times a day during the season"],
        ["Stat corrections", "By Thursday morning. The league makes most of them Monday to Wednesday."],
      ],
    },
    { type: "note", title: "Last import: December 26, 2026", text: "Week 16 of the 2026 season was still being played, so its games are incomplete." },
    { type: "section", title: "Known gaps" },
    {
      type: "table", plain: true,
      columns: ["Gap", "What it means for you"],
      widths: [260],
      rows: [
        ["No snap counts before 2013", "A player who was on the field without a stat may be missing from those seasons"],
        ["Some players have no snap ID match", "Their snaps can’t be linked, so `offenseSnaps` is `null`"],
        ["Preseason and playoffs", "Not included in any answer"],
        ["Routes run", "nflverse doesn’t publish them for each player"],
      ],
    },
  ],
} satisfies Page;
