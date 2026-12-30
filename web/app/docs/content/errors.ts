import type { Page } from "./types";

export default {
  title: "Errors",
  lead: "Every error has the same shape. Read `detail` first, because it says what to fix.",
  blocks: [
    { type: "section", title: "The error body", text: "It follows [RFC 9457] and arrives as `application/problem+json`." },
    {
      type: "fields",
      fields: [
        { name: "status", type: "integer", text: "The HTTP status, repeated in the body." },
        { name: "title", type: "string", text: "The name of the status." },
        { name: "detail", type: "string", text: "What went wrong, in one sentence." },
        { name: "instance", type: "string", text: "The path you requested." },
        { name: "code", type: "string", text: "A fixed name for the error that your code can check." },
      ],
    },
    { type: "section", title: "400 Bad Request", text: "A value is missing, out of range or doesn’t fit with another one. Change the request before you send it again." },
    { type: "code", status: "400 Bad Request", code: `{
  "status": 400,
  "title": "Bad Request",
  "detail": "beforeWeek must be 1–18",
  "instance": "/api/v1/players/00-0036963/stats", …
}` },
    { type: "section", title: "404 Not Found", text: "The player, team or week doesn’t exist. Check the ID with [Search players]." },
    { type: "code", status: "404 Not Found", code: `{
  "status": 404,
  "title": "Not Found",
  "detail": "Unknown player 00-0000000",
  "instance": "/api/v1/players/00-0000000/stats", …
}` },
    { type: "section", title: "429 Too Many Requests", text: "You passed the [rate limit] for a minute or for the month. After a minute limit, wait for the number of seconds in the `Retry-After` header, then try again." },
    { type: "code", status: "429 Too Many Requests", code: `{
  "status": 429,
  "title": "Too Many Requests",
  "detail": "Try again in 12 seconds.",
  "instance": "/api/v1/players", …
}` },
    { type: "section", title: "500 Internal Server Error", text: "Something failed on our side. Try once more. If it keeps happening, open an issue on [GitHub] with the path and the time." },
    { type: "code", status: "500 Internal Server Error", code: `{
  "status": 500,
  "title": "Internal Server Error",
  "detail": "The request could not be completed.",
  "instance": "/api/v1/signals", …
}` },
    { type: "section", title: "What isn’t an error", text: "A search with no match and a player with no earlier games both return `200 OK`. [Missing games] shows what they look like." },
  ],
} satisfies Page;
