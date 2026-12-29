import type { Page } from "./types";

export default {
  title: "Authentication",
  lead: "No key needed. Send a request and you get an answer.",
  blocks: [
    { type: "section", title: "Send a request", text: "There is no account to create, no header to add and nothing to keep secret." },
    { type: "request", path: "/seasons" },
    { type: "section", title: "Fair use", text: "Without keys, limits are counted by IP address. People on the same network share one allowance. [Rate limits] has the numbers." },
    { type: "section", title: "If keys are added later", text: "This page and the [Changelog] will say so before anything changes for you." },
    { type: "note", title: "Working on a server?", text: "One server is one IP address, so all its visitors share a single allowance. Save answers you use often." },
  ],
} satisfies Page;
