export function getDiscoveryLocationLabel(payload) {
  const country = payload?.location?.country?.trim();
  const code = payload?.location?.countryCode?.trim();
  if (country || code) return country || code;
  if (payload?.reason === "explicit_worldwide") return "Worldwide";
  if (payload?.reason === "ip_lookup_failed") return "Country not detected";
  if (payload?.reason === "location_headers_missing") return "Country not detected";
  return "Location unavailable";
}
