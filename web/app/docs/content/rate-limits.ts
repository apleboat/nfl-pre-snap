import type { Page } from "./types";

export default {
  title: "Rate limits",
  lead: "You can send 60 requests a minute. Every response tells you how many you have left.",
  blocks: [
    { type: "section", title: "The limit", text: "60 requests in any minute, counted by IP address. Every endpoint counts the same." },
    { type: "section", title: "Headers to watch", text: "Read these on any response to see where you stand." },
    {
      type: "table",
      columns: ["Header", "What it means", "Example"],
      widths: [240, 340],
      rows: [
        ["X-RateLimit-Limit", "Requests allowed each minute", "`60`"],
        ["X-RateLimit-Remaining", "Requests left in this minute", "`59`"],
        ["X-RateLimit-Reset", "Seconds until the count starts over", "`42`"],
      ],
    },
    { type: "section", title: "When you go over", text: "You get a `429` with a `Retry-After` header. Nothing is blocked for longer than that, and the wait doesn’t grow." },
    { type: "code", status: "429 Too Many Requests", code: `X-RateLimit-Limit: 60
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 12
Retry-After: 12

{
  "status": 429,
  "title": "Too Many Requests",
  "detail": "Try again in 12 seconds.",
  "instance": "/v1/players"
}` },
    { type: "text", text: "Wait, then send the same request again." },
    { type: "code", code: {
      curl: `# Waits for Retry-After, then tries once more
curl --retry 1 "https://api.presnap.dev/v1/players?name=amon%20ra"`,
      TypeScript: `async function get(url: string) {
  let res = await fetch(url);
  if (res.status === 429) {
    const seconds = Number(res.headers.get("Retry-After"));
    await new Promise((done) => setTimeout(done, seconds * 1000));
    res = await fetch(url);
  }
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}`,
      Python: `import time, requests

def get(url):
    res = requests.get(url)
    if res.status_code == 429:
        time.sleep(int(res.headers["Retry-After"]))
        res = requests.get(url)
    res.raise_for_status()
    return res.json()`,
    } },
    { type: "section", title: "Send fewer requests", text: "Use [Season replay] to get all 18 weeks in one request instead of 18.\n\nSave the answers for past seasons. They rarely change." },
    { type: "note", title: "Need more?", text: "[Run it locally] and there is no limit at all." },
  ],
} satisfies Page;
