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

type LocationStatus = "loading" | "idle" | "granted" | "denied" | "unavailable" | "error";

type LocationContextValue = {
  location: UserLocation | null;
  nearbyBusinessOrder: Record<string, number>;
  nearbyBusinessDistance: Record<string, number>;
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
  const [nearbyBusinessOrder, setNearbyBusinessOrder] = useState<Record<string, number>>({});
  const [nearbyBusinessDistance, setNearbyBusinessDistance] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<LocationStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const loadNearbyBusinessOrder = useCallback(async (coordinates: UserLocation) => {
    const supabase = createSupabaseBrowserClient();
    const order: Record<string, number> = {};
    const distances: Record<string, number> = {};
    let rank = 0;

    for (let offset = 0; offset < 1000; offset += 100) {
      const { data, error } = await supabase.rpc("get_nearby_public_business_branches", {
        p_latitude: coordinates.latitude,
        p_longitude: coordinates.longitude,
        p_search: null,
        p_limit: 100,
        p_offset: offset,
      });
      if (error || !Array.isArray(data)) break;

      for (const branch of data as Array<{
        business_id: string;
        distance_meters: number;
      }>) {
        if (!branch.business_id || order[branch.business_id] !== undefined) continue;
        order[branch.business_id] = rank++;
        distances[branch.business_id] = branch.distance_meters;
      }
      if (data.length < 100) break;
    }
    setNearbyBusinessOrder(order);
    setNearbyBusinessDistance(distances);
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
          void loadNearbyBusinessOrder(nextLocation);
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
        { enableHighAccuracy: false, timeout: 12_000, maximumAge: 5 * 60_000 },
      );
    });
  }, [loadNearbyBusinessOrder]);

  useEffect(() => {
    const savedLocation = readSessionLocation();
    const restoreTimer = window.setTimeout(() => {
      if (savedLocation) {
        setLocation(savedLocation);
        setStatus("granted");
        void loadNearbyBusinessOrder(savedLocation);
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

      if (cancelled || savedLocation || window.sessionStorage.getItem(SESSION_ATTEMPT_KEY) === "1") return;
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
  }, [loadNearbyBusinessOrder, requestLocation]);

  const value = useMemo(
    () => ({
      location,
      nearbyBusinessOrder,
      nearbyBusinessDistance,
      status,
      error,
      requestLocation,
    }),
    [location, nearbyBusinessOrder, nearbyBusinessDistance, status, error, requestLocation],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useTwimziLocation() {
  const context = useContext(LocationContext);
  if (!context) throw new Error("useTwimziLocation must be used inside LocationProvider.");
  return context;
}
