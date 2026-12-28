export function getVisitorIp(headers: Headers, options?: { trustCloudflare?: boolean; trustVercel?: boolean }): string;
export function resolveIpDiscoveryLocationWithFallback(headers: Headers, options?: { trustCloudflare?: boolean; trustVercel?: boolean }): Promise<{
  countryCode: string; country: string; city?: string; state?: string; source: "ip"; approximate: true;
} | null>;
