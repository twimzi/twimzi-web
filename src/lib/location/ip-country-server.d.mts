type HeaderReader = { get(name: string): string | null };
export function getVisitorIp(headers: HeaderReader, options?: { trustCloudflare?: boolean; trustVercel?: boolean }): string;
export function resolveIpDiscoveryLocationWithFallback(headers: HeaderReader, options?: { trustCloudflare?: boolean; trustVercel?: boolean }): Promise<{
  countryCode: string; country: string; city?: string; state?: string; source: "ip"; approximate: true;
} | null>;
