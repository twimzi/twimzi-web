export type Coordinates = {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
};

const LOCATION_DISTANCE_TIERS_KM = [5, 25, 100, 500] as const;

export function getDistanceKm(from: Coordinates, to: Coordinates): number | null {
  const values = [from.latitude, from.longitude, to.latitude, to.longitude];
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    return null;
  }

  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(to.latitude! - from.latitude!);
  const longitudeDelta = toRadians(to.longitude! - from.longitude!);
  const fromLatitude = toRadians(from.latitude!);
  const toLatitude = toRadians(to.latitude!);

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function getLocationTier(distanceKm: number | null): number {
  if (distanceKm === null) return LOCATION_DISTANCE_TIERS_KM.length + 1;
  return LOCATION_DISTANCE_TIERS_KM.findIndex((limit) => distanceKm <= limit) === -1
    ? LOCATION_DISTANCE_TIERS_KM.length
    : LOCATION_DISTANCE_TIERS_KM.findIndex((limit) => distanceKm <= limit);
}

export function sortByNearest<T>(
  items: readonly T[],
  origin: Coordinates | null,
  getCoordinates: (item: T) => Coordinates,
): T[] {
  if (!origin) return [...items];

  return items
    .map((item, index) => ({
      item,
      index,
      distance: getDistanceKm(origin, getCoordinates(item)),
    }))
    .sort((a, b) => {
      const tierDifference = getLocationTier(a.distance) - getLocationTier(b.distance);
      if (tierDifference !== 0) return tierDifference;
      if (a.distance === null && b.distance === null) return a.index - b.index;
      if (a.distance === null) return 1;
      if (b.distance === null) return -1;
      return a.distance - b.distance || a.index - b.index;
    })
    .map(({ item }) => item);
}
