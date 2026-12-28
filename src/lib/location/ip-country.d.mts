export type IpDiscoveryLocation = {
  countryCode: string;
  country: string;
  city?: string;
  state?: string;
  source: "ip";
  approximate: true;
};
export function resolveIpDiscoveryLocation(headers: Headers): IpDiscoveryLocation | null;
export function matchesDiscoveryCountry(row: { country_code?: string | null; country?: string | null }, location: { countryCode?: string; country?: string }): boolean;
export function getFirstPageDiscoveryUrl(input: string): string;
