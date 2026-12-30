import type { Page } from "./types";

export default {
  title: "Sample sizes and limitations",
  lead: "An average of two games and an average of twelve look the same. PRESNAP always tells you which one you have.",
  blocks: [
    { type: "section", title: "Fields to read first" },
    {
      type: "fields",
      fields: [
        { name: "sampleSize", type: "integer", text: "Games behind the answer. Each window in `trends` has its own." },
        { name: "weeks", type: "integer[]", text: "The exact weeks in a window. The last 3 games are not always the last 3 weeks." },
        { name: "warnings", type: "string[]", text: "Reasons to be careful. An empty list means none were found." },
      ],
    },
    { type: "text", text: "Here is the last 3 window for Amon-Ra St. Brown before Week 10. It skips Week 8 because Detroit had a bye." },
    { type: "code", status: "200 OK", code: `"last3": {
  "sampleSize": 3,
  "weeks": [6, 7, 9],
  "receiving": { "yards": 228, "yardsPerGame": 76.0, … },
  "warnings": ["Small sample: fewer than 4 games."], …
}` },
    { type: "section", title: "Warnings", text: "Every window checks itself. A last 3 window always carries the small sample warning." },
    {
      type: "table", plain: true,
      columns: ["Warning", "When you see it"],
      widths: [330],
      rows: [
        ["Small sample: fewer than 4 games.", "The window has 1 to 3 games"],
        ["Only 4 of 5 games available.", "The window asked for more games than there are"],
        ["No eligible games. Per-game averages are unavailable.", "There is nothing before the cutoff"],
        ["Missing snap data. Games without recorded stats may be absent.", "At least one game has no snap count"],
        ["Snap-only games count toward sample size with zero recorded production.", "He was on the field in at least one game without a stat"],
      ],
    },
    { type: "section", title: "Games with few snaps", text: "A player who leaves early drags an average down. `healthySnapAvg` averages only the games where he played at least half of the offensive snaps, and `caveats` names the games it skipped." },
    { type: "code", status: "200 OK", code: `"totals": { "yardsPerGame": 73.7, "healthySnapAvg": 80.4, … },
"caveats": [
  "Week 13: 6% of offensive snaps. Excluded from the 50%+ average only."
]` },
    { type: "section", title: "What the numbers can’t tell you", text: "They describe past games. They are not a projection of the next one.\n\nThey don’t account for weather, injuries or a change of coach.\n\n[Weekly signals] need at least 6 games and start at Week 9." },
  ],
} satisfies Page;
