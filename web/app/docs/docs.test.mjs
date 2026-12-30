// Run with: node --test app/docs/docs.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { findEntries } from "./find-entries.ts";
import { linkTo, neighbors } from "./nav.ts";
import { fillPath, requestCode } from "./request-code.ts";

test("empty fields stay out of the address and values are escaped", () => {
  assert.equal(fillPath("/players/{playerId}/stats", { playerId: "a/b $&", season: "2025", without: " " }), "/players/a%2Fb%20%24%26/stats?season=2025");
  assert.equal(fillPath("/players", { name: "" }), "/players");
});

test("long curl lines are split before the question mark", () => {
  assert.equal(requestCode("/players?name=amon%20ra").curl, 'curl "https://api.presnap.dev/v1/players?name=amon%20ra"');
  assert.match(requestCode("/players/00-0036963/trends?season=2025&beforeWeek=6").curl, /trends\\\n\?season/);
});

test("Previous and Next stay inside a tab", () => {
  assert.equal(neighbors("/docs").previous, undefined);
  assert.equal(neighbors("/docs/data-model").next.name, "Chart the last 5 games");
  assert.equal(neighbors("/docs/chart-last-5-games").next.name, "Errors");
  assert.equal(neighbors("/docs/sources").next, undefined);
});

test("links to unwritten pages are plain text and misspelled ones fail", () => {
  assert.equal(linkTo("Season replay"), undefined);
  assert.throws(() => linkTo("Sesaon replay"));
});

test("search needs every word and puts page names first", () => {
  const entries = [
    { href: "1", page: "Quickstart", heading: "Errors here", text: "" },
    { href: "2", page: "Errors", heading: "", text: "rate" },
    { href: "3", page: "Rate limits", heading: "", text: "errors" },
  ];
  assert.deepEqual(findEntries(entries, "ERRORS").map(({ href }) => href), ["2", "1", "3"]);
  assert.deepEqual(findEntries(entries, "rate errors").map(({ href }) => href), ["2", "3"]);
  assert.equal(findEntries(entries, "").length, 2);
});
