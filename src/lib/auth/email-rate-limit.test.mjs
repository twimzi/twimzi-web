import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimitHash, getTrustedClientIp, normalizeEmailAddress } from "./email-rate-limit.mjs";

test("normalizes and validates email addresses", () => {
  assert.equal(normalizeEmailAddress("  Ravinder@Example.COM "), "ravinder@example.com");
  assert.equal(normalizeEmailAddress("invalid"), null);
  assert.equal(normalizeEmailAddress(""), null);
});

test("does not trust forwarded IP headers unless the deployment proxy is configured", () => {
  const headers = new Headers({
    "x-forwarded-for": "203.0.113.99, 198.51.100.10",
    "cf-connecting-ip": "203.0.113.88",
  });
  assert.equal(getTrustedClientIp(headers), null);
  assert.equal(getTrustedClientIp(headers, { cloudflare: true }), "203.0.113.88");
  assert.equal(getTrustedClientIp(headers, { hosting: true }), "198.51.100.10");
});

test("rejects malformed proxy IP values", () => {
  assert.equal(getTrustedClientIp(new Headers({ "cf-connecting-ip": "not-an-ip" }), { cloudflare: true }), null);
});

test("HMAC keys are stable, scoped and do not expose their source values", () => {
  const emailKey = createRateLimitHash("server-secret", "email", "user@example.com");
  const ipKey = createRateLimitHash("server-secret", "ip", "203.0.113.10");
  assert.match(emailKey, /^[a-f0-9]{64}$/);
  assert.match(ipKey, /^[a-f0-9]{64}$/);
  assert.notEqual(emailKey, createRateLimitHash("server-secret", "ip", "user@example.com"));
  assert.notEqual(emailKey, "user@example.com");
});
