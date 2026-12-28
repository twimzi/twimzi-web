function normalizeLocationText(value) {
  return typeof value === "string"
    ? value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLocaleLowerCase()
    : "";
}

export function parseCoordinatePair(latitudeValue, longitudeValue) {
  if (latitudeValue === null || latitudeValue === undefined || String(latitudeValue).trim() === "" ||
      longitudeValue === null || longitudeValue === undefined || String(longitudeValue).trim() === "") {
    return null;
  }
  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }
  return { latitude, longitude };
}

/**
 * Resolve an IP-derived city to one unambiguous Photon city point.
 * Country code and (when supplied) region must match exactly. This point is
 * approximate and is used only for ranking, never persisted as a user's GPS.
 */
export function selectPhotonCityCoordinates(features, location) {
  const city = normalizeLocationText(location?.city);
  const state = normalizeLocationText(location?.state);
  const countryCode = typeof location?.countryCode === "string" ? location.countryCode.trim().toUpperCase() : "";
  if (!city || !/^[A-Z]{2}$/.test(countryCode) || !Array.isArray(features)) return null;

  const candidates = [];
  for (const feature of features) {
    const properties = feature?.properties;
    const coordinates = feature?.geometry?.coordinates;
    if (!properties || !Array.isArray(coordinates) || coordinates.length < 2) continue;
    if (String(properties.countrycode ?? "").trim().toUpperCase() !== countryCode) continue;
    if (state && normalizeLocationText(properties.state) !== state) continue;

    const names = [properties.city, properties.name, properties.district, properties.county]
      .map(normalizeLocationText);
    if (!names.includes(city)) continue;

    const longitude = Number(coordinates[0]);
    const latitude = Number(coordinates[1]);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) continue;
    candidates.push({ latitude, longitude, approximate: true });
  }

  const unique = new Map(candidates.map((item) => [`${item.latitude},${item.longitude}`, item]));
  return unique.size === 1 ? [...unique.values()][0] : null;
}
