import type { NextRequest } from "next/server";
import { apiUrl } from "../../../requests";
import { engineUrl, limiter, problem, visitor } from "../../guards";

// Longer than the 20 seconds the engine gets to answer.
export const maxDuration = 30;

const perMinute = limiter(30, 60_000);
const perDay = limiter(1_000, 24 * 60 * 60_000);

/** Sends a playground or Try it request to the engine with the site's own key, which never leaves this server. */
export async function GET(request: NextRequest) {
  const url = apiUrl && engineUrl(apiUrl, request.nextUrl.pathname.slice("/api/playground".length), request.nextUrl.search);
  if (url === null) return problem(404, "NOT_FOUND", "The playground only answers /api/v1/ addresses.");

  const ip = visitor(request.headers);
  const wait = perMinute(ip) || perDay(ip);
  if (wait) {
    const when = wait > 60 ? "The playground has a daily limit. Get a free API key to keep going." : `Try again in ${wait} seconds.`;
    return problem(429, "RATE_LIMIT_EXCEEDED", when, { "Retry-After": String(wait) });
  }

  const unavailable = () => problem(503, "PLAYGROUND_UNAVAILABLE", "The playground is unavailable right now. Try again later.");
  if (!url) return unavailable();
  try {
    const key = process.env.PRESNAP_PLAYGROUND_API_KEY;
    const answer = await fetch(url, {
      headers: key ? { "X-API-Key": key } : {},
      cache: "no-store",
      // Following a redirect could hand the key to another site.
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    const body = await answer.text();
    // These are about the site's key, which the visitor can't fix.
    if (answer.status === 401 || body.includes('"MONTHLY_QUOTA_EXCEEDED"')) {
      console.error(`The engine refused PRESNAP_PLAYGROUND_API_KEY with HTTP ${answer.status}`);
      return unavailable();
    }
    const headers = new Headers({ "Cache-Control": "no-store" });
    for (const name of ["Content-Type", "Retry-After"]) {
      const value = answer.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(body, { status: answer.status, headers });
  } catch (error) {
    console.error("The playground could not reach the engine", error);
    return unavailable();
  }
}

const refuse = () => problem(405, "METHOD_NOT_ALLOWED", "The playground only accepts GET.", { Allow: "GET" });
export { refuse as HEAD, refuse as POST, refuse as PUT, refuse as PATCH, refuse as DELETE, refuse as OPTIONS };
