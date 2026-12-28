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
import { useRouter } from "next/navigation";

export type UserLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: number;
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
  displayName?: string;
};

type LocationStatus = "loading" | "idle" | "granted" | "denied" | "unavailable" | "error";

export type ManualBusinessLocation = { city: string; state: string; country?: string; countryCode?: string; latitude?: number; longitude?: number; level?: "city" | "state" | "country"; displayName?: string };

type LocationContextValue = {
  location: UserLocation | null;
  manualLocation: ManualBusinessLocation | null;
  locationName: string | null;
  setManualLocation: (value: ManualBusinessLocation) => Promise<void>;
  clearLocation: () => Promise<void>;
  status: LocationStatus;
  error: string | null;
  requestLocation: () => Promise<UserLocation | null>;
};

const LocationContext = createContext<LocationContextValue | null>(null);
const SESSION_LOCATION_KEY = "twimzi-user-location-v1";
const SESSION_ATTEMPT_KEY = "twimzi-location-auto-attempted-v1";
const SESSION_MANUAL_LOCATION_KEY = "twimzi-manual-location-v1";
const AUTO_REQUEST_DELAY_MS = 10_000;

function refreshDiscoveryFromFirstPage(router: ReturnType<typeof useRouter>) {
  const url = new URL(window.location.href);
  const hadPage = url.searchParams.has("page");
  url.searchParams.delete("page");
  if (hadPage) {
    router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
  } else {
    router.refresh();
  }
}

async function reverseGeocodeLocation(latitude: number, longitude: number) {
  try {
    const url = new URL("/api/location/reverse-geocode", window.location.origin);
    url.searchParams.set("latitude", String(latitude));
    url.searchParams.set("longitude", String(longitude));
    const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json() as {
      city?: string;
      state?: string;
      country?: string;
      countryCode?: string;
      displayName?: string;
    };
    const city = data.city?.trim() || "";
    const state = data.state?.trim() || "";
    const country = data.country?.trim() || "";
    const countryCode = data.countryCode?.trim().toUpperCase() || "";
    if (!country || !/^[A-Z]{2}$/.test(countryCode)) return null;
    const displayName = data.displayName?.trim() || [city, state, country].filter(Boolean).join(", ");
    return { city, state, country, countryCode, displayName };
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
  const [status, setStatus] = useState<LocationStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const setManualLocation = useCallback(async (value: ManualBusinessLocation) => {
    const city = value.city.trim();
    const state = value.state.trim();
    const country = value.country?.trim() ?? "";
    const countryCode = value.countryCode?.trim().toUpperCase() ?? "";
    if (!city && !state && !country && !countryCode) return;

    const saved: ManualBusinessLocation = {
      ...value,
      city,
      state,
      country,
      countryCode,
      displayName: value.displayName || [city, state, country].filter(Boolean).join(", "),
    };
    setLocation(null);
    setLocationName(null);
    setManualLocationState(saved);
    setStatus("idle");
    setError(null);
    try { window.sessionStorage.setItem(SESSION_MANUAL_LOCATION_KEY, JSON.stringify(saved)); } catch { /* Session preference remains in memory. */ }
    try { window.sessionStorage.removeItem(SESSION_LOCATION_KEY); } catch { /* Ignore unavailable storage. */ }

    try {
      const response = await fetch("/api/location/preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          state,
          country,
          countryCode,
          latitude: value.latitude,
          longitude: value.longitude,
          level: value.level,
          displayName: saved.displayName,
        }),
      });
      if (!response.ok) throw new Error("Location preference could not be saved.");
      refreshDiscoveryFromFirstPage(router);
    } catch {
      setError("Your location is active for this session, but could not be saved for server discovery. Please try again.");
    }
  }, [router]);

  const clearLocation = useCallback(async () => {
    try {
      const response = await fetch("/api/location/preference", { method: "DELETE" });
      if (!response.ok) throw new Error("Location preference could not be cleared.");
      window.sessionStorage.removeItem(SESSION_LOCATION_KEY);
      window.sessionStorage.removeItem(SESSION_MANUAL_LOCATION_KEY);
      window.sessionStorage.removeItem(SESSION_ATTEMPT_KEY);
    } catch {
      setError("We could not clear the saved location. Please try again.");
      return;
    }
    setLocation(null);
    setManualLocationState(null);
    setLocationName(null);
    setStatus("idle");
    setError(null);
    refreshDiscoveryFromFirstPage(router);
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
            try {
              const preferenceResponse = await fetch("/api/location/preference", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  latitude: enrichedLocation.latitude,
                  longitude: enrichedLocation.longitude,
                  city: enrichedLocation.city,
                  state: enrichedLocation.state,
                  country: enrichedLocation.country,
                  countryCode: enrichedLocation.countryCode,
                }),
              });
              if (!preferenceResponse.ok) throw new Error("GPS preference could not be saved.");
              refreshDiscoveryFromFirstPage(router);
            } catch {
              setError("GPS was detected, but server discovery could not save your country preference. Please retry location access.");
            }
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
  }, [router]);

  useEffect(() => {
    const savedLocation = readSessionLocation();
    let savedManualLocation: ManualBusinessLocation | null = null;
    try { savedManualLocation = JSON.parse(window.sessionStorage.getItem(SESSION_MANUAL_LOCATION_KEY) ?? "null") as ManualBusinessLocation | null; } catch { savedManualLocation = null; }
    const restoreTimer = window.setTimeout(() => {
      if (savedLocation) {
        setLocation(savedLocation);
        setLocationName(savedLocation.displayName ?? "Current GPS location");
        setStatus("granted");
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
  }, [requestLocation, setManualLocation]);

  const value = useMemo(
    () => ({
      location,
      manualLocation,
      locationName,
      setManualLocation,
      clearLocation,
      status,
      error,
      requestLocation,
    }),
    [location, manualLocation, locationName, setManualLocation, clearLocation, status, error, requestLocation],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useTwimziLocation() {
  const context = useContext(LocationContext);
  if (!context) throw new Error("useTwimziLocation must be used inside LocationProvider.");
  return context;
}
