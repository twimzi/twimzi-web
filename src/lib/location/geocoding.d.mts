export type CoordinatePair = { latitude: number; longitude: number };
export function parseCoordinatePair(latitudeValue: string | number | null | undefined, longitudeValue: string | number | null | undefined): CoordinatePair | null;
export function selectPhotonCityCoordinates(features: unknown[], location: { city?: string; state?: string; countryCode?: string }): (CoordinatePair & { approximate: true }) | null;
