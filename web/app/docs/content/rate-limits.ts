import type { Page } from "./types";

export default {
  title: "Rate limits",
  lead: "Your plan sets how many requests you can send each minute and each month.",
  blocks: [
    { type: "section", title: "Limits by plan" },
    {
      type: "table", plain: true,
      columns: ["Plan", "Each minute", "Each month"],
      widths: [200, 200],
      rows: [
        ["Starter (Free)", { wide: "60", phone: "60 a minute" }, { wide: "5,000", phone: "5,000 a month" }],
        ["Builder", { wide: "120", phone: "120 a minute" }, { wide: "25,000", phone: "25,000 a month" }],
        ["Pro", { wide: "300", phone: "300 a minute" }, { wide: "150,000", phone: "150,000 a month" }],
      ],
    },
    { type: "text", text: "Starter has these limits during early launch. They may later go down to 30 a minute and 1,000 a month, with notice.\n\n[Search players] and [Seasons] don’t count toward the month. They still count toward the minute." },
    { type: "section", title: "Headers to watch", text: "Read these on any response to see where you stand." },
    {
      type: "table",
      columns: ["Header", "What it means", "Example"],
      widths: [240, 340],
      rows: [
        ["X-RateLimit-Limit", "Requests allowed each minute", "`60`"],
        ["X-RateLimit-Remaining", "Requests left in this minute", "`59`"],
        ["X-Requests-Remaining", "Requests left in this month", "`4999`"],
      ],
    },
    { type: "section", title: "When you go over", text: "You get a `429`. If you passed the limit for a minute, `Retry-After` says how many seconds to wait. If `X-Requests-Remaining` is `0`, you have used the whole month. `code` is then `MONTHLY_QUOTA_EXCEEDED`, and trying again won’t help until next month." },
    { type: "code", status: "429 Too Many Requests", code: `X-RateLimit-Limit: 60
X-RateLimit-Remaining: 0
X-Requests-Remaining: 4210
Retry-After: 12

{
  "detail": "Try again in 12 seconds.",
  "instance": "/api/v1/players",
  "status": 429,
  "title": "Too Many Requests",
  "type": "about:blank",
  "code": "RATE_LIMIT_EXCEEDED"
}` },
    { type: "text", text: "After a minute limit, wait and send the same request again." },
    { type: "code", code: {
      curl: `# Waits for Retry-After, then tries once more
curl --retry 1 "https://api.presnap.dev/api/v1/players?name=amon%20ra" \\
  -H "X-API-Key: $PRESNAP_KEY"`,
      TypeScript: `const headers = { "X-API-Key": process.env.PRESNAP_KEY! };

async function get(url: string) {
  let res = await fetch(url, { headers });
  if (res.status === 429) {
    const seconds = Number(res.headers.get("Retry-After"));
    await new Promise((done) => setTimeout(done, seconds * 1000));
    res = await fetch(url, { headers });
  }
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}`,
      Python: `import os, time, requests

headers = {"X-API-Key": os.environ["PRESNAP_KEY"]}

def get(url):
    res = requests.get(url, headers=headers)
    if res.status_code == 429:
        time.sleep(int(res.headers["Retry-After"]))
        res = requests.get(url, headers=headers)
    res.raise_for_status()
    return res.json()`,
    } },
    { type: "section", title: "Send fewer requests", text: "Use [Season replay] to get all 18 weeks in one request instead of 18.\n\nSave the answers for past seasons. They rarely change." },
    { type: "note", title: "Need more?", text: "Builder and Pro will have higher limits. They are planned, so email [support@presnap.dev] for early access. The [FAQ] has the prices. If you [run it locally], there is no limit." },
  ],
} satisfies Page;
