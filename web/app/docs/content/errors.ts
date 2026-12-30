import type { Page } from "./types";

export default {
  title: "Errors",
  lead: "Every error has the same shape. Read `detail` first, because it says what to fix.",
  blocks: [
    { type: "section", title: "The error body", text: "It follows [RFC 9457] and arrives as `application/problem+json`." },
    {
      type: "fields",
      fields: [
        { name: "type", type: "string", text: "Always `about:blank`. Use `code` to tell errors apart." },
        { name: "status", type: "integer", text: "The HTTP status, repeated in the body." },
        { name: "title", type: "string", text: "The name of the status." },
        { name: "detail", type: "string", text: "What went wrong, in one sentence." },
        { name: "instance", type: "string", text: "The path you requested." },
        { name: "code", type: "string", text: "A fixed name for the error that your code can check." },
      ],
    },
    { type: "section", title: "400 Bad Request", text: "A value is missing, out of range or doesn’t fit with another one. Change the request before you send it again." },
    { type: "code", status: "400 Bad Request", code: `{
  "detail": "beforeWeek must be 1–18",
  "instance": "/api/v1/players/00-0036963/stats",
  "status": 400,
  "title": "Bad Request",
  "type": "about:blank",
  "code": "INVALID_PARAMETER"
}` },
    { type: "section", title: "401 Unauthorized", text: "The key is missing (`MISSING_API_KEY`), or it is unknown or no longer active (`INVALID_API_KEY`). [Authentication] shows how to send it. No key yet? [Get a free API key]." },
    { type: "code", status: "401 Unauthorized", code: `{
  "detail": "Send your API key in the X-API-Key header.",
  "instance": "/api/v1/signals",
  "status": 401,
  "title": "Unauthorized",
  "type": "about:blank",
  "code": "MISSING_API_KEY"
}` },
    { type: "section", title: "404 Not Found", text: "The player, team, season or week doesn’t exist. `code` says which: `PLAYER_NOT_FOUND`, `TEAM_NOT_FOUND`, `SEASON_NOT_FOUND` or `WEEK_NOT_FOUND`. Plain `NOT_FOUND` means the address is wrong. Check player IDs with [Search players]." },
    { type: "code", status: "404 Not Found", code: `{
  "detail": "Unknown player 00-0000000",
  "instance": "/api/v1/players/00-0000000/stats",
  "status": 404,
  "title": "Not Found",
  "type": "about:blank",
  "code": "PLAYER_NOT_FOUND"
}` },
    { type: "section", title: "429 Too Many Requests", text: "You passed the [rate limit] for a minute or for the month. After a minute limit, wait for the number of seconds in the `Retry-After` header, then try again. After a month limit, `code` is `MONTHLY_QUOTA_EXCEEDED` and there is no `Retry-After`." },
    { type: "code", status: "429 Too Many Requests", code: `{
  "detail": "Try again in 12 seconds.",
  "instance": "/api/v1/players",
  "status": 429,
  "title": "Too Many Requests",
  "type": "about:blank",
  "code": "RATE_LIMIT_EXCEEDED"
}` },
    { type: "section", title: "500 Internal Server Error", text: "Something failed on our side. Try once more. If it keeps happening, open an issue on [GitHub] with the path and the time." },
    { type: "code", status: "500 Internal Server Error", code: `{
  "detail": "The request could not be completed.",
  "instance": "/api/v1/signals",
  "status": 500,
  "title": "Internal Server Error",
  "type": "about:blank",
  "code": "INTERNAL_ERROR"
}` },
    { type: "section", title: "503 Service Unavailable", text: "The server is working on too many requests at once. Wait for the number of seconds in the `Retry-After` header, then send the same request again. This request still counts toward your [rate limit]." },
    { type: "code", status: "503 Service Unavailable", code: `{
  "detail": "The server is busy. Try again in a few seconds.",
  "instance": "/api/v1/players/00-0036963/matchup",
  "status": 503,
  "title": "Service Unavailable",
  "type": "about:blank",
  "code": "SERVER_BUSY"
}` },
    { type: "section", title: "What isn’t an error", text: "A search with no match and a player with no earlier games both return `200 OK`. [Missing games] shows what they look like." },
  ],
} satisfies Page;
