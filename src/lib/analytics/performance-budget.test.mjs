import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("CI performance budget checks Core Web Vitals field targets and static assets", () => {
  const budget = readFileSync("scripts/check-performance-budgets.mjs", "utf8");
  const tracker = readFileSync("src/components/analytics/analytics-tracker.tsx", "utf8");
  const docs = readFileSync("docs/performance-budgets.md", "utf8");
  for (const target of ["lcp_ms", "cls", "inp_ms"]) {
    assert.ok(budget.includes(target));
    assert.ok(tracker.includes(target));
  }
  assert.ok(budget.includes("MAX_TOTAL_CLIENT_JS_GZIP_BYTES"));
  assert.ok(budget.includes("MAX_SINGLE_CHUNK_GZIP_BYTES"));
  assert.ok(budget.includes("MAX_PUBLIC_IMAGE_BYTES"));
  assert.ok(budget.includes("MAX_FONT_BYTES"));
  assert.ok(docs.includes("<= 2,500 ms"));
  assert.ok(docs.includes("<= 0.10"));
  assert.ok(docs.includes("<= 200 ms"));
});
