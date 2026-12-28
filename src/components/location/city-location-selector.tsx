"use client";

import { useEffect, useMemo, useState } from "react";
import { LocateFixed, MapPin, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useTwimziLocation } from "@/components/location/location-provider";

type PublicLocation = { business_id: string; city: string | null; state: string | null };

export function CityLocationSelector() {
  const { manualLocation, locationName, status, requestLocation, setManualLocation } = useTwimziLocation();
  const [open, setOpen] = useState(false);
  const [locations, setLocations] = useState<Array<{ city: string; state: string }>>([]);
  const [city, setCity] = useState(manualLocation?.city ?? "");
  const [state, setState] = useState(manualLocation?.state ?? "");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || locations.length) return;
    let active = true;
    const load = async () => {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.rpc("get_public_business_locations");
      if (!active || !Array.isArray(data)) return;
      const unique = new Map<string, { city: string; state: string }>();
      for (const row of data as PublicLocation[]) {
        const c = row.city?.trim();
        const s = row.state?.trim();
        if (c && s) unique.set(`${c.toLowerCase()}|${s.toLowerCase()}`, { city: c, state: s });
      }
      setLocations([...unique.values()].sort((a, b) => a.city.localeCompare(b.city)));
    };
    void load();
    return () => { active = false; };
  }, [open, locations.length]);

  const matchingCities = useMemo(
    () => locations.filter((item) => item.city.toLowerCase() === city.trim().toLowerCase()),
    [locations, city],
  );

  const apply = async () => {
    const match = locations.find((item) => item.city.toLowerCase() === city.trim().toLowerCase() && item.state.toLowerCase() === state.trim().toLowerCase());
    if (!city.trim() || !state.trim()) return;
    setLoading(true);
    await setManualLocation({ city: match?.city ?? city, state: match?.state ?? state });
    setLoading(false);
    setOpen(false);
  };

  const activeLabel = manualLocation ? manualLocation.city : status === "granted" ? (locationName ?? "Current GPS location") : "Choose city";

  return (
    <div className="relative min-w-0 w-[132px] sm:w-[148px] xl:w-[156px] 2xl:w-[176px] shrink-0">
      <div className="flex min-w-0 items-center gap-1">
        <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Choose your city for nearby discovery" className="inline-flex h-9 min-w-0 w-full shrink items-center justify-start gap-1.5 rounded-full border border-teal-100/80 bg-white/90 px-2.5 text-[11px] font-semibold text-teal-800 shadow-[0_1px_3px_rgba(15,118,110,0.08)] backdrop-blur transition hover:border-teal-200 hover:bg-teal-50 sm:px-3 sm:text-xs">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span className="min-w-0 flex-1 truncate text-left" title={activeLabel}>{activeLabel}</span>
        </button>
        {status !== "granted" ? (
          <button type="button" onClick={() => void requestLocation()} title="Use GPS location" aria-label="Use GPS location" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-primary-light)]">
            <LocateFixed className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="absolute right-0 top-[calc(100%+10px)] z-[80] w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-[var(--color-border)] bg-white p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[var(--color-text)]">Set your discovery location</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">Choose a city to see nearby businesses first.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close location selector" className="rounded-full p-1.5 text-[var(--color-text-muted)] hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>
          <label className="mt-4 block text-xs font-semibold text-[var(--color-text-secondary)]" htmlFor="twimzi-location-city">City</label>
          <input id="twimzi-location-city" list="twimzi-location-cities" value={city} onChange={(event) => { setCity(event.target.value); const found = locations.find((item) => item.city.toLowerCase() === event.target.value.trim().toLowerCase()); if (found) setState(found.state); }} placeholder="e.g. Ludhiana" className="mt-1 h-11 w-full rounded-xl border border-[var(--color-border)] px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
          <datalist id="twimzi-location-cities">{locations.map((item) => <option key={`${item.city}-${item.state}`} value={item.city}>{item.state}</option>)}</datalist>
          <label className="mt-3 block text-xs font-semibold text-[var(--color-text-secondary)]" htmlFor="twimzi-location-state">State / Province</label>
          <input id="twimzi-location-state" list="twimzi-location-states" value={state} onChange={(event) => setState(event.target.value)} placeholder="e.g. Punjab" className="mt-1 h-11 w-full rounded-xl border border-[var(--color-border)] px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
          <datalist id="twimzi-location-states">{matchingCities.map((item) => <option key={item.state} value={item.state} />)}</datalist>
          <div className="mt-4 flex gap-2">
            <button type="button" disabled={!city.trim() || !state.trim() || loading} onClick={() => void apply()} className="h-10 flex-1 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{loading ? "Applying..." : "Apply location"}</button>
            <button type="button" onClick={() => { setCity(""); setState(""); void requestLocation(); setOpen(false); }} className="h-10 rounded-xl border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-text-secondary)]">Use GPS</button>
          </div>
          <p className="mt-3 text-[11px] leading-4 text-[var(--color-text-muted)]">Your selection is kept for this browser session. You can change it anytime.</p>
        </div>
      ) : null}
    </div>
  );
}
