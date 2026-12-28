import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export function normalizeEmailAddress(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function getTrustedClientIp(headers, trust = {}) {
  let candidate = null;
  if (trust.vercel === true) {
    candidate = headers.get("x-real-ip");
  } else if (trust.cloudflare === true) {
    candidate = headers.get("cf-connecting-ip");
  } else if (trust.hosting === true) {
    candidate = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? null;
  }
  const normalized = candidate?.trim() ?? "";
  return normalized && isIP(normalized) ? normalized : null;
}

export function createRateLimitHash(secret, scope, value) {
  if (typeof secret !== "string" || !secret || (scope !== "email" && scope !== "ip") ||
      typeof value !== "string" || !value) {
    throw new TypeError("A secret, supported scope and value are required.");
  }
  return createHmac("sha256", secret).update(`${scope}:${value}`).digest("hex");
}
