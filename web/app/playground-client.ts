import { apiUrl } from "./requests";

export type Run = { running: true } | { body: string; data: unknown } | {
  error: string;
  /** Seconds until the visitor may ask again, if they reached the limit for this minute. */
  retryIn?: number;
};

/** Sends one request, such as "/api/v1/players?name=amon%20ra", through our own server, which adds the API key. Problems come back as text a visitor can act on. */
export function request(path: string): Promise<Run> {
  const current = pending.get(path);
  if (current) return current;
  const next = fetchResult(path).finally(() => pending.delete(path));
  pending.set(path, next);
  return next;
}

// Share concurrent reads only. A later Run always asks for fresh data.
const pending = new Map<string, Promise<Run>>();

const KEEP_FOR = 5 * 60_000;
const KEEP = 60;
const kept = new Map<string, { at: number; run: Run }>();

/** Like request, but an answer from the last few minutes is used again, so going back to a week is free and instant. */
export async function recall(path: string): Promise<Run> {
  const saved = kept.get(path);
  if (saved && Date.now() - saved.at < KEEP_FOR) return saved.run;
  const run = await request(path);
  if ("data" in run) {
    kept.delete(path);
    kept.set(path, { at: Date.now(), run });
    if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
  }
  return run;
}

async function fetchResult(path: string): Promise<Run> {
  if (!apiUrl) return { error: "This page isn’t connected to an API yet." };
  try {
    const response = await fetch(`/api/playground${path}`, { signal: AbortSignal.timeout(22_000) });
    const data = JSON.parse(await response.text());
    // Large season responses only need formatting when someone opens Code or copies JSON.
    let formatted: string | undefined;
    if (response.ok) {
      return {
        data,
        get body() {
          return formatted ??= JSON.stringify(data, null, 2);
        },
      };
    }
    const wait = Number(response.headers.get("Retry-After"));
    if (response.status === 429 && wait > 0 && wait <= 60) {
      return { error: "The playground allows 30 requests a minute.", retryIn: wait };
    }
    return { error: `The API answered HTTP ${response.status}: ${data.detail?.replace(/\.$/, "") ?? "no reason given"}.` };
  } catch (error) {
    return { error: explain(error) };
  }
}

/** Why a request got no usable answer, in words a visitor can act on. */
export function explain(error: unknown) {
  if (error instanceof SyntaxError) return "The API sent something that isn’t JSON. Try again in a minute.";
  const slow = error instanceof DOMException && error.name === "TimeoutError";
  return slow ? "The API took too long to answer. Try again." : "Couldn’t reach the API. Check that it’s running, then try again.";
}
