export type IpDiscoveryLocation = {
  countryCode: string;
  country: string;
  city?: string;
  state?: string;
  source: "ip";
  approximate: true;
};
export function resolveIpDiscoveryLocation(headers: Headers): IpDiscoveryLocation | null;
