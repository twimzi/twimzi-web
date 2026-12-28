"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export type UserLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: number;
  city?: string;
  state?: string;
  country?: string;
  displayName?: string;
};

type LocationStatus = "loading" | "idle" | "granted" | "denied" | "unavailable" | "error";

export type ManualBusinessLocation = { city: string; state: string; country?: string; countryCode?: string; level?: "city" | "state" | "country"; displayName?: string };

type LocationContextValue = {
  location: UserLocation | null;
  manualLocation: ManualBusinessLocation | null;
  locationName: string | null;
  setManualLocation: (value: ManualBusinessLocation) => Promise<void>;
  nearbyBusinessOrder: Record<string, number>;
  nearbyBusinessDistance: Record<string, number>;
  status: LocationStatus;
  error: string | null;
  requestLocation: () => Promise<UserLocation | null>;
};

const LocationContext = createContext<LocationContextValue | null>(null);
const SESSION_LOCATION_KEY = "twimzi-user-location-v1";
const SESSION_ATTEMPT_KEY = "twimzi-location-auto-attempted-v1";
const SESSION_MANUAL_LOCATION_KEY = "twimzi-manual-location-v1";
const AUTO_REQUEST_DELAY_MS = 10_000;
const LOCAL_PRIORITY_RADIUS_METERS = 50_000;

async function reverseGeocodeLocation(latitude: number, longitude: number) {
  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
      { headers: { Accept: "application/json" }, cache: "no-store" },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      locality?: string;
      city?: string;
      principalSubdivision?: string;
      countryName?: string;
    };
    const city = data.city?.trim() || data.locality?.trim() || "";
    const state = data.principalSubdivision?.trim() || "";
    const country = data.countryName?.trim() || "";
    const displayName = [city, state, country].filter(Boolean).join(", ");
    return displayName ? { city, state, country, displayName } : null;
  } catch {
    return null;
  }
}

function readSessionLocation(): UserLocation | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserLocation;
    if (
      !Number.isFinite(parsed.latitude) ||
      !Number.isFinite(parsed.longitude) ||
      parsed.latitude < -90 ||
      parsed.latitude > 90 ||
      parsed.longitude < -180 ||
      parsed.longitude > 180
    ) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [manualLocation, setManualLocationState] = useState<ManualBusinessLocation | null>(null);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [nearbyBusinessOrder, setNearbyBusinessOrder] = useState<Record<string, number>>({});
  const [nearbyBusinessDistance, setNearbyBusinessDistance] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<LocationStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const loadNearbyBusinessOrder = useCallback(async (coordinates: UserLocation) => {
    const supabase = createSupabaseBrowserClient();
    const nearbyRows: Array<{ business_id: string; distance_meters: number }> = [];

    for (let offset = 0; offset < 1000; offset += 100) {
      const { data, error } = await supabase.rpc("get_nearby_public_business_branches", {
        p_latitude: coordinates.latitude,
        p_longitude: coordinates.longitude,
        p_search: null,
        p_limit: 100,
        p_offset: offset,
      });
      if (error || !Array.isArray(data)) break;
      nearbyRows.push(...(data as Array<{ business_id: string; distance_meters: number }>));
      if (data.length < 100) break;
    }

    const { data: locationData } = await supabase.rpc("get_public_business_locations_v2");
    const locationRows = Array.isArray(locationData)
      ? (locationData as Array<{ business_id: string; city: string | null; state: string | null; country: string | null; country_code: string | null }>)
      : [];
    const normalize = (value: string | null | undefined) => (value ?? "").trim().toLocaleLowerCase();
    const nearby = nearbyRows
      .filter((row) => row.business_id && Number.isFinite(row.distance_meters))
      .sort((a, b) => a.distance_meters - b.distance_meters);
    const nearbyIds = new Set(nearby.map((row) => row.business_id));
    const cityMatches = coordinates.city
      ? locationRows.filter(
          (row) =>
            normalize(row.city) === normalize(coordinates.city) &&
            (!coordinates.state || normalize(row.state) === normalize(coordinates.state)),
        )
      : [];
    const stateMatches = coordinates.state
      ? locationRows.filter((row) => normalize(row.state) === normalize(coordinates.state))
      : [];
    const order: Record<string, number> = {};
    const distances: Record<string, number> = {};
    let rank = 0;
    const add = (businessId: string, distance?: number) => {
      if (!businessId || order[businessId] !== undefined) return;
      order[businessId] = rank++;
      if (distance !== undefined && distance <= LOCAL_PRIORITY_RADIUS_METERS) distances[businessId] = distance;
    };

    // Keep genuinely nearby GPS listings first; do not let distant mapped cities outrank local city/state listings.
    for (const row of nearby) {
      if (row.distance_meters <= LOCAL_PRIORITY_RADIUS_METERS) add(row.business_id, row.distance_meters);
    }
    for (const row of cityMatches) add(row.business_id);
    for (const row of stateMatches) add(row.business_id);
    // Do not promote distant GPS-mapped businesses above unranked listings.
    // Once nearby, same-city, and same-state matches are ranked, all remaining
    // businesses retain the original page/query order.

    setNearbyBusinessOrder(order);
    setNearbyBusinessDistance(distances);
  }, []);


  const setManualLocation = useCallback(async (value: ManualBusinessLocation) => {
    const city = value.city.trim();
    const state = value.state.trim();
    const country = value.country?.trim() ?? "";
    if (!city && !state && !country) return;
    const supabase = createSupabaseBrowserClient();
    const { data, error: locationError } = await supabase.rpc("get_public_business_locations_v2");
    if (locationError || !Array.isArray(data)) {
      setError("We could not load businesses for that location. Please try again.");
      return;
    }
    const rows = data as Array<{ business_id: string; city: string | null; state: string | null; country: string | null; country_code: string | null }>;
    const normalized = (text: string | null | undefined) => (text ?? "").trim().toLocaleLowerCase();
    const matches = rows.filter((row) => {
      if (value.level === "country") return !!(value.countryCode || country) && (value.countryCode ? normalized(row.country_code) === normalized(value.countryCode) : normalized(row.country) === normalized(country));
      if (value.level === "state") return !!state && normalized(row.state) === normalized(state) &&
        (!!value.countryCode ? normalized(row.country_code) === normalized(value.countryCode) : !!country && normalized(row.country) === normalized(country));
      return !!city && normalized(row.city) === normalized(city) &&
        (!state || normalized(row.state) === normalized(state)) &&
        (!!value.countryCode ? normalized(row.country_code) === normalized(value.countryCode) : !!country && normalized(row.country) === normalized(country));
    });
    const order: Record<string, number> = {};
    matches.forEach((row, index) => { if (row.business_id && order[row.business_id] === undefined) order[row.business_id] = index; });
    setLocation(null);
    setLocationName(null);
    setNearbyBusinessDistance({});
    setNearbyBusinessOrder(order);
    setManualLocationState({ ...value, city, state, country, displayName: value.displayName || [city, state, country].filter(Boolean).join(", ") });
    setStatus("idle");
    setError(null);
    const saved = { ...value, city, state, country };
    try { window.sessionStorage.setItem(SESSION_MANUAL_LOCATION_KEY, JSON.stringify(saved)); } catch { /* Session preference remains in memory. */ }
    try {
      await fetch("/api/location/preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saved),
      });
      router.refresh();
    } catch { /* Client-side ranking remains available if the location preference cookie cannot be saved. */ }
    try { window.sessionStorage.removeItem(SESSION_LOCATION_KEY); } catch { /* Ignore unavailable storage. */ }
  }, [router]);

  const requestLocation = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      setError("This browser does not support location services.");
      return Promise.resolve(null);
    }

    setError(null);
    return new Promise<UserLocation | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const nextLocation: UserLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            capturedAt: Date.now(),
          };
          void (async () => {
            const place = await reverseGeocodeLocation(nextLocation.latitude, nextLocation.longitude);
            const enrichedLocation: UserLocation = { ...nextLocation, ...(place ?? {}) };
            try {
              window.sessionStorage.setItem(SESSION_LOCATION_KEY, JSON.stringify(enrichedLocation));
            } catch {
              // Keep the location in memory if browser storage is unavailable.
            }
            setLocation(enrichedLocation);
            setLocationName(place?.displayName ?? "Current GPS location");
            setManualLocationState(null);
            try { window.sessionStorage.removeItem(SESSION_MANUAL_LOCATION_KEY); } catch { /* Ignore unavailable storage. */ }
            setStatus("granted");
            await loadNearbyBusinessOrder(enrichedLocation);
            try {
              await fetch("/api/location/preference", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  latitude: enrichedLocation.latitude,
                  longitude: enrichedLocation.longitude,
                  city: enrichedLocation.city,
                  state: enrichedLocation.state,
                  country: enrichedLocation.country,
                }),
              });
              router.refresh();
            } catch { /* Client-side ranking remains available if the preference cookie cannot be saved. */ }
            resolve(enrichedLocation);
          })();
        },
        (geoError) => {
          if (geoError.code === geoError.PERMISSION_DENIED) {
            setStatus("denied");
            setError("Location access is blocked. Enable it in your browser's site settings to see nearby results.");
          } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
            setStatus("error");
            setError("Your current location could not be detected. Check your device location settings and try again.");
          } else {
            setStatus("error");
            setError("Location request timed out. Please try again.");
          }
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 12_000, maximumAge: 5 * 60_000 },
      );
    });
  }, [loadNearbyBusinessOrder, router]);

  useEffect(() => {
    const savedLocation = readSessionLocation();
    let savedManualLocation: ManualBusinessLocation | null = null;
    try { savedManualLocation = JSON.parse(window.sessionStorage.getItem(SESSION_MANUAL_LOCATION_KEY) ?? "null") as ManualBusinessLocation | null; } catch { savedManualLocation = null; }
    const restoreTimer = window.setTimeout(() => {
      if (savedLocation) {
        setLocation(savedLocation);
        setLocationName(savedLocation.displayName ?? "Current GPS location");
        setStatus("granted");
        void loadNearbyBusinessOrder(savedLocation);
      } else if ((savedManualLocation?.city || savedManualLocation?.state || savedManualLocation?.country)) {
        void setManualLocation(savedManualLocation);
      } else {
        setStatus("idle");
      }
    }, 0);

    if (!("geolocation" in navigator)) {
      window.clearTimeout(restoreTimer);
      window.setTimeout(() => setStatus("unavailable"), 0);
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    const scheduleRequest = async () => {
      try {
        if ("permissions" in navigator) {
          const permission = await navigator.permissions.query({ name: "geolocation" });
          if (cancelled) return;
          if (permission.state === "denied") {
            setStatus("denied");
            return;
          }
        }
      } catch {
        // Permissions API is optional; geolocation remains the source of truth.
      }

      if (cancelled || savedLocation || savedManualLocation || window.sessionStorage.getItem(SESSION_ATTEMPT_KEY) === "1") return;
      timer = window.setTimeout(() => {
        if (cancelled) return;
        try {
          window.sessionStorage.setItem(SESSION_ATTEMPT_KEY, "1");
        } catch {
          // The request still occurs only once during this mount.
        }
        void requestLocation();
      }, AUTO_REQUEST_DELAY_MS);
    };

    void scheduleRequest();
    return () => {
      cancelled = true;
      window.clearTimeout(restoreTimer);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [loadNearbyBusinessOrder, requestLocation, setManualLocation]);

  const value = useMemo(
    () => ({
      location,
      manualLocation,
      locationName,
      setManualLocation,
      nearbyBusinessOrder,
      nearbyBusinessDistance,
      status,
      error,
      requestLocation,
    }),
    [location, manualLocation, locationName, setManualLocation, nearbyBusinessOrder, nearbyBusinessDistance, status, error, requestLocation],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useTwimziLocation() {
  const context = useContext(LocationContext);
  if (!context) throw new Error("useTwimziLocation must be used inside LocationProvider.");
  return context;
}
