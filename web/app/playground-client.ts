import { requests } from "./requests";

export const example = JSON.stringify(
  [
    {
      playerId: "00-0036963",
      name: "Amon-Ra St. Brown",
      position: "WR",
      team: "DET",
      receivingLogUrl: requests[1].path,
    },
  ],
  null,
  2,
);

export async function fetchResponse(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  const content = await response.text();
  const isJson = response.headers.get("content-type")?.includes("json");

  return {
    body: isJson ? JSON.stringify(JSON.parse(content), null, 2) : content,
    status: response.ok ? `${response.status} OK` : `HTTP ${response.status}`,
    ok: response.ok,
  };
}
