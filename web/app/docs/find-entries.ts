/** One place search can open: a page, or a section of it. */
export type Entry = { href: string; page: string; heading: string; text: string };

/** Entries that contain every word. Page names come first, then headings, then text. */
export function findEntries(entries: Entry[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  // Nothing typed yet, so list the pages.
  if (!words.length) return entries.filter(({ heading }) => !heading);
  const has = (text: string) => words.every((word) => text.toLowerCase().includes(word));
  const rank = ({ page, heading, text }: Entry) =>
    !heading && has(page) ? 0 : heading && has(heading) ? 1 : has(`${page} ${heading} ${text}`) ? 2 : 3;
  return [0, 1, 2].flatMap((level) => entries.filter((entry) => rank(entry) === level)).slice(0, 20);
}
