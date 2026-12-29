import test from "node:test";
import assert from "node:assert/strict";
import { getClsValue, getInpValue, getWebVitalRating, updateClsSession } from "./web-vitals.mjs";

test("classifies LCP, CLS and INP against Core Web Vitals thresholds", () => {
  assert.equal(getWebVitalRating("lcp_ms", 2500), "good");
  assert.equal(getWebVitalRating("lcp_ms", 2501), "needs-improvement");
  assert.equal(getWebVitalRating("lcp_ms", 4001), "poor");
  assert.equal(getWebVitalRating("cls", 0.1), "good");
  assert.equal(getWebVitalRating("cls", 0.11), "needs-improvement");
  assert.equal(getWebVitalRating("cls", 0.26), "poor");
  assert.equal(getWebVitalRating("inp_ms", 200), "good");
  assert.equal(getWebVitalRating("inp_ms", 201), "needs-improvement");
  assert.equal(getWebVitalRating("inp_ms", 501), "poor");
});

test("CLS uses the maximum session window and ignores recent-input shifts", () => {
  let state = { sessionStart: null, lastStart: null, sessionValue: 0, maxSessionValue: 0 };
  state = updateClsSession(state, { startTime: 100, value: 0.04 });
  state = updateClsSession(state, { startTime: 400, value: 0.03 });
  state = updateClsSession(state, { startTime: 600, value: 0.2, hadRecentInput: true });
  assert.equal(getClsValue(state), 0.07);
  state = updateClsSession(state, { startTime: 1800, value: 0.05 });
  assert.equal(getClsValue(state), 0.07);
  state = updateClsSession(state, { startTime: 2400, value: 0.08 });
  assert.equal(getClsValue(state), 0.13);
});

test("INP uses the 98th percentile of per-interaction maximum durations", () => {
  assert.equal(getInpValue(new Map()), null);
  assert.equal(getInpValue(new Map([[1, 90], [2, 160], [3, 220]])), 220);
  const values = Array.from({ length: 50 }, (_, index) => index * 10);
  assert.equal(getInpValue(values), 480);
});

test("invalid metric values do not receive a performance rating", () => {
  assert.equal(getWebVitalRating("lcp_ms", -1), null);
  assert.equal(getWebVitalRating("cls", Number.NaN), null);
  assert.equal(getWebVitalRating("unknown", 10), null);
});
