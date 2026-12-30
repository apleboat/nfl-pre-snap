import type { Page } from "./types";

export default {
  title: "Authentication",
  lead: "Requests to the hosted API need a key. Send it in the `X-API-Key` header.",
  blocks: [
    { type: "section", title: "Get a key", text: "[Get a free API key] with your email address. It’s on the Starter plan, and we show it once, so save it right away." },
    { type: "section", title: "Save your key", text: "Keep your key in an environment variable named `PRESNAP_KEY`, and the examples in these docs run as they are." },
    { type: "code", title: "Terminal", code: `export PRESNAP_KEY="ps_live_your_key"` },
    { type: "section", title: "Send a request" },
    { type: "request", path: "/seasons" },
    { type: "section", title: "Keep it private", text: "Call the API from your server. A key in browser code or a public repository can be copied by anyone, and their requests count against your plan.\n\nIf your key gets out, write to [support@presnap.dev]." },
    { type: "section", title: "What works without a key", text: "The [playground] and the Try it forms in these docs don’t need one. Neither does a copy you [run locally]." },
    { type: "note", title: "Plans", text: "Your plan sets how many requests you can send. [Rate limits] has the numbers, and the [FAQ] has the prices." },
  ],
} satisfies Page;
