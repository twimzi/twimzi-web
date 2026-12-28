export type BranchGeocodeAddress = {
  address_line_1?: string | null;
  address_line_2?: string | null;
  landmark?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postal_code?: string | null;
  location_country_code?: string | null;
};

export type GeocodeCandidate = {
  latitude: number;
  longitude: number;
  countryCode: string;
  city: string;
  state: string;
  country: string;
};

export function normalizeLocationText(value: string | null | undefined): string {
  return (value ?? "").normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\\s+/g, " ");
}

export function isValidCoordinate(latitude: unknown, longitude: unknown): boolean {
  return typeof latitude === "number" && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
    typeof longitude === "number" && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

export function buildPhotonQuery(branch: BranchGeocodeAddress): string {
  return [
    branch.address_line_1, branch.address_line_2, branch.landmark,
    branch.city, branch.state, branch.postal_code, branch.country,
  ].map((value) => (value ?? "").trim()).filter(Boolean).join(", ");
}

export function parsePhotonCandidate(
  feature: unknown,
  expected: Pick<BranchGeocodeAddress, "country" | "location_country_code">,
): GeocodeCandidate | null {
  if (!feature || typeof feature !== "object") return null;
  const item = feature as {
    geometry?: { coordinates?: unknown };
    properties?: Record<string, unknown>;
  };
  const coordinates = item.geometry?.coordinates;
  if (!Array.isArray(coordinates) || !isValidCoordinate(coordinates[1], coordinates[0])) return null;
  const properties = item.properties;
  if (!properties) return null;

  const countryCode = String(properties.countrycode ?? "").trim().toUpperCase();
  const country = String(properties.country ?? "").trim();
  const expectedCode = String(expected.location_country_code ?? "").trim().toUpperCase();
  const expectedCountry = normalizeLocationText(expected.country);
  if (expectedCode && countryCode !== expectedCode) return null;
  if (!expectedCode && expectedCountry && normalizeLocationText(country) !== expectedCountry) return null;
  if (!countryCode || !/^[A-Z]{2}$/.test(countryCode) || !country) return null;

  return {
    latitude: coordinates[1] as number,
    longitude: coordinates[0] as number,
    countryCode,
    country,
    city: String(properties.city || properties.district || properties.name || "").trim(),
    state: String(properties.state || "").trim(),
  };
}

export function matchesBranchPlace(
  candidate: Pick<GeocodeCandidate, "city" | "state">,
  branch: Pick<BranchGeocodeAddress, "city" | "state">,
): boolean {
  const expectedCity = normalizeLocationText(branch.city);
  const foundCity = normalizeLocationText(candidate.city);
  if (!expectedCity || !foundCity || expectedCity !== foundCity) return false;
  const expectedState = normalizeLocationText(branch.state);
  const foundState = normalizeLocationText(candidate.state);
  return !expectedState || !foundState || expectedState === foundState;
}
