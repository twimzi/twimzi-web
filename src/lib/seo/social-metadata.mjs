export const DEFAULT_SOCIAL_IMAGE_URL = "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg";
export const DEFAULT_SOCIAL_IMAGE_ALT = "Twimzi — discover local businesses worldwide";
const CANONICAL_ORIGIN = "https://www.twimzi.com";

/** Convert Markdown-authored CMS text into plain text suitable for social previews. */
export function stripMarkdown(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/~~~[\s\S]*?~~~/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    .replace(/<https?:\/\/[^>]+>/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, "")
    .replace(/^\s*[-*_]{3,}\s*$/gm, " ")
    .replace(/(\*\*|__|~~|\*|_|\x60)/g, "")
    .replace(/\\([\\\x60*_{}\[\]()#+.!>-])/g, "$1")
    .replace(/[\t\r\n]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function getSocialImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return DEFAULT_SOCIAL_IMAGE_URL;
  const candidate = value.trim();
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return new URL(candidate, CANONICAL_ORIGIN).toString();
  }
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? url.toString() : DEFAULT_SOCIAL_IMAGE_URL;
  } catch {
    return DEFAULT_SOCIAL_IMAGE_URL;
  }
}

export function getSocialImageMetadata(value, alt = DEFAULT_SOCIAL_IMAGE_ALT) {
  const url = getSocialImageUrl(value);
  const isKnown1200x630 = url === DEFAULT_SOCIAL_IMAGE_URL || url.includes("/api/og/business/");
  return [{
    url,
    alt: stripMarkdown(alt) || DEFAULT_SOCIAL_IMAGE_ALT,
    ...(isKnown1200x630 ? { width: 1200, height: 630, type: url === DEFAULT_SOCIAL_IMAGE_URL ? "image/jpeg" : "image/png" } : {}),
  }];
}
