export function normalizeEmailAddress(value: unknown): string | null;
export function getTrustedClientIp(headers: Headers, trust?: { vercel?: boolean; cloudflare?: boolean; hosting?: boolean }): string | null;
export function createRateLimitHash(secret: string, scope: "email" | "ip", value: string): string;
