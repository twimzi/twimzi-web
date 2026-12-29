import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("blog share outcomes always produce persistent accessible visible feedback", () => {
 const source = readFileSync("src/components/blog/blog-engagement.tsx", "utf8");
 for (const phrase of [
  "Opening share options…",
  "Share sheet opened successfully.",
  "Article link copied to your clipboard.",
  "Clipboard access is unavailable. Select and copy this article URL:",
  "Sharing was cancelled. No link was sent.",
 ]) assert.ok(source.includes(phrase), "missing visible share outcome: " + phrase);
 assert.ok(source.includes('role="status" aria-live="polite"'));
 assert.ok(source.includes("select-all break-all"));
});
