// Run with: node --test app/api/guards.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { engineUrl, isEmail, limiter, visitor } from "./guards.ts";

const base = "https://api.example.com";

test("only /api/v1/ addresses on the engine get through", () => {
  assert.equal(engineUrl(base, "/api/v1/players", "?name=amon%20ra").href, "https://api.example.com/api/v1/players?name=amon%20ra");
  assert.equal(engineUrl(base, "/api/v1/players/a%20b/stats", "").pathname, "/api/v1/players/a%20b/stats");
  for (const path of [
    "/internal/api-keys", "/api/v1", "/api/v2/x", "/actuator/health", "//evil.example/api/v1/x", "@evil.example/api/v1/x",
    "/api/v1/../../internal/api-keys", "/api/v1/%2e%2e/%2E%2e/internal/api-keys", "/api/v1/..%2f..%2finternal/api-keys",
    "/api/v1/..%5c..%5cinternal", "/api/v1/..\\..\\internal/api-keys", "/api/v1/%252e%252e/x", "/api/v1/..;/..;/internal/api-keys", "/api/v1//x",
  ]) assert.equal(engineUrl(base, path, ""), null, path);
});

test("each visitor has their own limit, which clears after the window", () => {
  const check = limiter(2, 60_000);
  assert.deepEqual([check("a", 0), check("a", 1_000), check("a", 15_000)], [0, 0, 45]);
  assert.equal(check("b", 15_000), 0);
  assert.equal(check("a", 60_000), 0);
});

test("a visitor can't pick their own address", () => {
  assert.equal(visitor(new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" })), "1.1.1.1");
  assert.equal(visitor(new Headers({ "x-forwarded-for": "9.9.9.9, 1.1.1.1" })), "1.1.1.1");
});

test("emails follow the engine's rule", () => {
  assert.ok(isEmail(" you@example.com "));
  for (const value of ["", "you", "you@example", "a b@example.com", "a@@example.com", null, 5, ["a@b.co"], `${"a".repeat(250)}@b.co`]) assert.ok(!isEmail(value), String(value));
});
