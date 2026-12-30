/**
 * Allows each visitor `limit` requests per window. Every count clears at once when the window ends.
 * Returns 0 when the request may go on, or the seconds left to wait.
 *
 * shortcut: counts live in this server's memory, so a restart clears them and two servers each allow the full amount.
 * Move them to a shared store or a Vercel Firewall rule once that matters.
 */
export function limiter(limit: number, windowMs: number) {
  const counts = new Map<string, number>();
  let ends = 0;
  return (visitor: string, now = Date.now()) => {
    if (now >= ends) {
      counts.clear();
      ends = now + windowMs;
    }
    const count = (counts.get(visitor) ?? 0) + 1;
    counts.set(visitor, count);
    return count > limit ? Math.ceil((ends - now) / 1000) : 0;
  };
}

/** Vercel sets x-real-ip itself, so a visitor can't fake it there. */
export function visitor(headers: Headers) {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
}

/** The engine address for a proxied path, or null unless it is under /api/v1/ on the engine itself. */
export function engineUrl(base: string, path: string, search: string) {
  if (!path.startsWith("/api/v1/")) return null;
  const url = new URL(base + path + search);
  // Dots are resolved by now. An encoded slash, backslash or percent sign could still turn into another path later.
  return url.pathname.startsWith("/api/v1/") && !/%(2f|5c|25)|;|\/\//i.test(url.pathname) ? url : null;
}

/** The same rule as the engine's ApiKeyController. */
export function isEmail(value: unknown): value is string {
  return typeof value === "string" && value.trim().length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());
}

/** An error in the engine's format, so callers handle both the same way. */
export function problem(status: number, code: string, detail: string, headers?: HeadersInit) {
  const response = Response.json({ type: "about:blank", status, detail, code }, { status, headers });
  response.headers.set("Content-Type", "application/problem+json");
  response.headers.set("Cache-Control", "no-store");
  return response;
}
