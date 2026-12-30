import type { Page } from "./types";

export default {
  title: "Sources and licenses",
  lead: "PRESNAP is built on nflverse, a set of open NFL datasets kept up by volunteers. Thank you to everyone who works on it.",
  blocks: [
    { type: "section", title: "Where each number comes from" },
    {
      type: "table", plain: true,
      columns: ["Data", "Used for", "License"],
      widths: [230, 300],
      rows: [
        ["Player and team stats", "Box scores, totals and trends", "[CC BY 4.0]"],
        ["Schedules", "Opponents, byes and results", "[CC BY 4.0]"],
        ["Players and rosters", "Names, positions, teams and IDs", "[CC BY 4.0]"],
        ["Snap counts", "Playing time. Collected by Pro Football Reference.", "[CC BY 4.0]"],
        ["Play by play", "Targets from each quarterback", "[CC BY 4.0]"],
      ],
    },
    { type: "text", text: "These are the licenses nflverse gives for its files. The original data belongs to its owners and may have its own terms." },
    { type: "section", title: "Give credit", text: "If you publish something made with PRESNAP, name the source. This line is enough." },
    { type: "code", title: "Credit line", code: "Data from nflverse (nflverse.com), CC BY 4.0, via PRESNAP" },
    { type: "section", title: "Not affiliated with the NFL", text: "PRESNAP is not affiliated with or endorsed by the NFL or its teams. Team names are used only to say who played." },
  ],
} satisfies Page;
