import { apiUrl } from "../../requests";
import { isEmail, limiter, problem, visitor } from "../guards";

const perHour = limiter(5, 60 * 60_000);

/** Creates a free Starter key for {"email": "..."}. The answer is the only time the key is shown. */
export async function POST(request: Request) {
  const wait = perHour(visitor(request.headers));
  if (wait) {
    return problem(429, "RATE_LIMIT_EXCEEDED", `Too many attempts. Try again in ${Math.ceil(wait / 60)} minutes.`, { "Retry-After": String(wait) });
  }

  // Another site's form can't send JSON without asking the browser first, which this route never allows.
  const isJson = request.headers.get("content-type")?.startsWith("application/json");
  const body = isJson ? await request.json().catch(() => null) : null;
  // People never see the website field. Bots fill it in.
  if (!body || body.website) return problem(400, "INVALID_REQUEST", "We couldn’t read that request. Reload the page and try again.");
  if (!isEmail(body.email)) return problem(400, "INVALID_EMAIL", "Enter an email address, such as you@example.com.");

  const failed = () => problem(503, "KEYS_UNAVAILABLE", "We couldn’t create a key right now. Try again later.");
  const secret = process.env.PRESNAP_INTERNAL_SECRET;
  if (!apiUrl || !secret) {
    console.error("Set NEXT_PUBLIC_API_URL and PRESNAP_INTERNAL_SECRET to create keys");
    return failed();
  }
  try {
    const answer = await fetch(`${apiUrl}/internal/api-keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Internal-Secret": secret },
      body: JSON.stringify({ email: body.email.trim() }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(9_000),
    });
    if (answer.status === 409) {
      return problem(409, "EMAIL_ALREADY_REGISTERED", "This email already has a free key. If you lost it, email support@presnap.dev and we’ll help.");
    }
    if (answer.status === 400) return problem(400, "INVALID_EMAIL", "Enter an email address, such as you@example.com.");
    if (answer.status !== 201) {
      console.error(`The engine refused to create a key with HTTP ${answer.status}`);
      return failed();
    }
    const { apiKey } = await answer.json();
    return Response.json({ apiKey }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not reach the engine to create a key", error);
    return failed();
  }
}
