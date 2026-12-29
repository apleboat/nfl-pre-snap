export const languages = ["curl", "TypeScript", "Python"] as const;
export type Language = (typeof languages)[number];

/** The address in every example. It isn't live yet, so Try it sends its request to the configured API instead. */
export const docsBase = "https://api.presnap.dev/v1";

/** Fits the width of the reading column. */
const LONGEST = 80;

/** One GET request as code. `named` gives curl a BASE variable too, for narrow boxes. */
export function requestCode(path: string, { base = docsBase, named = false } = {}): Record<Language, string> {
  const [route, query] = path.split("?");
  const more = query ? `\n    + "?${query}"` : "";
  const line = `curl "${named ? "$BASE" : base}${path}"`;
  // A backslash at the end of a line continues the address on the next one.
  const curl = query && (named ? path.length > 48 : line.length > LONGEST) ? line.replace("?", "\\\n?") : line;
  return {
    curl: named ? `BASE="${base}"\n\n${curl}` : curl,
    TypeScript: `const base = "${base}";\n\nconst res = await fetch(\n  base + "${route}"${more}\n);\nconst data = await res.json();`,
    Python: `import requests\n\nbase = "${base}"\nres = requests.get(\n  base + "${route}"${more}\n)\ndata = res.json()`,
  };
}

/** Fills a path such as "/players/{playerId}/stats" with form values. Empty ones stay out of it. */
export function fillPath(path: string, values: Record<string, string>) {
  const query: string[] = [];
  let route = path;
  for (const [name, value] of Object.entries(values)) {
    const text = encodeURIComponent(value.trim());
    if (route.includes(`{${name}}`)) route = route.replace(`{${name}}`, () => text);
    else if (text) query.push(`${name}=${text}`);
  }
  return query.length ? `${route}?${query.join("&")}` : route;
}
