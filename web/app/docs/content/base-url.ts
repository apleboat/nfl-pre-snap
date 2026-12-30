import type { Page } from "./types";

export default {
  title: "Base URL and versions",
  lead: "Every request starts with the same address. The version is part of it, so your code keeps working when the API changes.",
  blocks: [
    { type: "section", title: "Base URL" },
    { type: "code", title: "Base URL", code: "https://api.presnap.dev/api/v1" },
    { type: "text", text: "All endpoints use `GET` over HTTPS and answer in JSON. Paths in these docs start after `/api/v1`, so `/players` means the full address below." },
    { type: "request", path: "/players?name=amon%20ra" },
    { type: "section", title: "What can change in v1", text: "These can happen at any time. Write code that ignores fields it doesn’t know." },
    {
      type: "table", plain: true,
      columns: ["Change", "Example"],
      widths: [260],
      rows: [
        ["A new endpoint", "A path for kickers appears"],
        ["A new optional parameter", "A filter for home games"],
        ["A new field in a response", "`games` starts to list the stadium"],
        ["New wording in a message", "A warning gets a clearer sentence"],
      ],
    },
    { type: "section", title: "What needs a new version", text: "We won’t make these changes inside v1." },
    {
      type: "table", plain: true,
      columns: ["Change", "Why it could break your code"],
      widths: [260],
      rows: [
        ["Removing or renaming a field", "Code that reads it finds nothing"],
        ["Changing a type", "A number becomes text, or a value becomes a list"],
        ["Changing what a number means", "The same request gives a different answer"],
        ["Making a parameter required", "Requests that worked start to fail"],
      ],
    },
    { type: "section", title: "When a new version arrives", text: "It gets its own address, such as `/api/v2`. v1 stays supported for 3 months after v2 ships, and the [Changelog] shows the end date and what to change." },
  ],
} satisfies Page;
