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

export type UserLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: number;
};

export type BusinessCoordinates = {
  latitude: number;
  longitude: number;
  city: string | null;
  state: string | null;
  country: string | null;
};

type LocationStatus = "loading" | "idle" | "granted" | "denied" | "unavailable" | "error";

type LocationContextValue = {
  location: UserLocation | null;
  businessCoordinates: Record<string, BusinessCoordinates>;
  status: LocationStatus;
  error: string | null;
  requestLocation: () => Promise<UserLocation | null>;
};

const LocationContext = createContext<LocationContextValue | null>(null);
const SESSION_LOCATION_KEY = "twimzi-user-location-v1";
const SESSION_ATTEMPT_KEY = "twimzi-location-auto-attempted-v1";
const AUTO_REQUEST_DELAY_MS = 10_000;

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
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [businessCoordinates, setBusinessCoordinates] = useState<Record<string, BusinessCoordinates>>({});
  const [status, setStatus] = useState<LocationStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const loadBusinessCoordinates = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    const { data, error: queryError } = await supabase.rpc("get_public_business_location_points");
    if (queryError || !Array.isArray(data)) return;

    const nextCoordinates: Record<string, BusinessCoordinates> = {};
    for (const row of data as Array<{
      business_id: string;
      latitude: number | null;
      longitude: number | null;
      city: string | null;
      state: string | null;
      country: string | null;
    }>) {
      if (
        row.business_id &&
        typeof row.latitude === "number" &&
        typeof row.longitude === "number"
      ) {
        nextCoordinates[row.business_id] = {
          latitude: row.latitude,
          longitude: row.longitude,
          city: row.city,
          state: row.state,
          country: row.country,
        };
      }
    }
    setBusinessCoordinates(nextCoordinates);
  }, []);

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
          try {
            window.sessionStorage.setItem(SESSION_LOCATION_KEY, JSON.stringify(nextLocation));
          } catch {
            // Keep the location in memory if browser storage is unavailable.
          }
          setLocation(nextLocation);
          setStatus("granted");
          void loadBusinessCoordinates();
          resolve(nextLocation);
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
        {
          enableHighAccuracy: false,
          timeout: 12_000,
          maximumAge: 5 * 60_000,
        },
      );
    });
  }, [loadBusinessCoordinates]);

  useEffect(() => {
    const savedLocation = readSessionLocation();
    if (savedLocation) {
      setLocation(savedLocation);
      setStatus("granted");
      void loadBusinessCoordinates();
    } else {
      setStatus("idle");
    }

    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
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
        // Permissions API is optional; getCurrentPosition remains the source of truth.
      }

      if (
        cancelled ||
        savedLocation ||
        window.sessionStorage.getItem(SESSION_ATTEMPT_KEY) === "1"
      ) return;

      timer = window.setTimeout(() => {
        if (cancelled) return;
        try {
          window.sessionStorage.setItem(SESSION_ATTEMPT_KEY, "1");
        } catch {
          // The component still requests only once during this mount.
        }
        void requestLocation();
      }, AUTO_REQUEST_DELAY_MS);
    };

    void scheduleRequest();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [loadBusinessCoordinates, requestLocation]);

  const value = useMemo(
    () => ({ location, businessCoordinates, status, error, requestLocation }),
    [location, businessCoordinates, status, error, requestLocation],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useTwimziLocation() {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error("useTwimziLocation must be used inside LocationProvider.");
  }
  return context;
}
