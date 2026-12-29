import { apiUrl } from "./requests";

export type Run = { running: true } | { body: string; data: unknown } | { error: string };

/** Sends one request, such as "/api/players?name=amon". Problems come back as text a visitor can act on. */
export async function request(path: string): Promise<Run> {
  if (!apiUrl) return { error: "This page isn’t connected to an API yet." };
  try {
    const response = await fetch(`${apiUrl}${path}`, { signal: AbortSignal.timeout(10_000) });
    const data = JSON.parse(await response.text());
    return response.ok
      ? { body: JSON.stringify(data, null, 2), data }
      : { error: `The API answered HTTP ${response.status}: ${data.detail ?? "no reason given"}.` };
  } catch (error) {
    if (error instanceof SyntaxError) return { error: "The API sent something that isn’t JSON. Try again in a minute." };
    const slow = error instanceof DOMException && error.name === "TimeoutError";
    return { error: slow ? "The API took longer than 10 seconds. Try again." : "Couldn’t reach the API. Check that it’s running, then try again." };
  }
}
