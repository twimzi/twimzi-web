export type IpDiscoveryLocation = {
  countryCode: string;
  country: string;
  city?: string;
  state?: string;
  source: "ip";
  approximate: true;
};
export function resolveIpDiscoveryLocation(headers: Headers, options?: { trustCloudflare?: boolean; trustVercel?: boolean }): IpDiscoveryLocation | null;
export function matchesDiscoveryCountry(row: { country_code?: string | null; country?: string | null }, location: { countryCode?: string; country?: string }): boolean;
export function getFirstPageDiscoveryUrl(input: string): string;

export function getDiscoveryDistanceTier(distanceMeters: number, branchState?: string | null, visitorState?: string | null): number;
