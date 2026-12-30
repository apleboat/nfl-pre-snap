import type { Page } from "./types";

export default {
  title: "Run it locally",
  lead: "One command starts the API and a database with every season on your own computer.",
  blocks: [
    { type: "section", title: "What you need" },
    {
      type: "table", plain: true,
      columns: ["Item", "How much"],
      widths: [200],
      rows: [
        ["Docker", "Docker Desktop, or Docker with Compose"],
        ["Disk space", "10 GB free"],
        ["Memory", "At least 4 GB available to Docker"],
        ["Internet", "For the first start only"],
      ],
    },
    { type: "section", title: "1. Get the code" },
    { type: "code", title: "Terminal", code: `git clone https://github.com/apleboat/nfl-pre-snap.git
cd nfl-pre-snap` },
    { type: "section", title: "2. Start it" },
    { type: "code", title: "Terminal", code: "docker compose up" },
    { type: "section", title: "3. Wait for the data", text: "The first start downloads and loads about 6.9 million rows. The API answers before that finishes, so early results can be incomplete. Wait for this line." },
    { type: "code", title: "Terminal output", code: "Catalog ready: 26 datasets in 109.2s" },
    { type: "text", text: "Then send your first local request. Later starts skip the download." },
    { type: "request", path: "/players?name=amon%20ra", base: "http://localhost:8080/api/v1" },
    { type: "section", title: "Stop it", text: "Your database and downloads are kept." },
    { type: "code", title: "Terminal", code: "docker compose down" },
    { type: "note", tone: "warning", title: "Don’t add -v", text: "`docker compose down -v` deletes the database. You would have to load everything again." },
  ],
} satisfies Page;
