"use client";

import { useEffect, useMemo, useState } from "react";
import { LocateFixed, LoaderCircle, MapPin, Search, X } from "lucide-react";
import { useTwimziLocation, type ManualBusinessLocation } from "@/components/location/location-provider";

type Suggestion = ManualBusinessLocation & {
  id: string;
  label: string;
  level: "city" | "state" | "country";
};

export function CityLocationSelector() {
  const { manualLocation, locationName, status, error, requestLocation, setManualLocation, clearLocation, setWorldwideLocation } = useTwimziLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selected, setSelected] = useState<Suggestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [ipCountryName, setIpCountryName] = useState<string | null>("Detecting location…");

  useEffect(() => {
    if (!open || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/location/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const payload = await response.json() as { suggestions?: Suggestion[] };
        if (!controller.signal.aborted) setSuggestions(payload.suggestions ?? []);
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  useEffect(() => {
    let active = true;
    void fetch("/api/location/status", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((payload: { mode?: string; location?: { country?: string; countryCode?: string } | null } | null) => {
        if (active) setIpCountryName(payload?.location?.country || payload?.location?.countryCode || (payload?.mode === "worldwide" ? "Worldwide" : null));
      })
      .catch(() => { if (active) setIpCountryName("Worldwide"); });
    return () => { active = false; };
  }, []);

  const uniqueSuggestions = useMemo(() => {
    const seen = new Set<string>();
    return suggestions.filter((item) => {
      const normalize = (value: string | undefined) => (value ?? "").normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").trim().toLocaleLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, " ");
      const countryKey = normalize(item.countryCode) || normalize(item.country);
      const key = item.level === "country" ? `country|${countryKey}` : item.level === "state" ? `state|${normalize(item.state)}|${countryKey}` : `city|${normalize(item.city)}|${normalize(item.state)}|${countryKey}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [suggestions]);

  const gpsFeedback = status === "loading" ? "Getting your location…" : status === "granted" ? "Using your current GPS location." : status === "denied" ? "Location permission was denied. Allow location access in your browser settings, then try again." : status === "unavailable" ? "Location is unavailable on this device or browser." : status === "timeout" ? "Location request timed out. Check your GPS signal and try again." : error;

  const activeLabel = useMemo(() => {
    if (manualLocation?.displayName) return manualLocation.displayName;
    if (manualLocation) return [manualLocation.city, manualLocation.state, manualLocation.country].filter(Boolean).join(", ");
    if (status === "granted") return locationName ?? "Current GPS location";
    return ipCountryName ?? "Worldwide";
  }, [manualLocation, locationName, status, ipCountryName]);

  const returnToCountryDefault = async () => {
    setApplying(true);
    try {
      if (!(await clearLocation())) return;
      const response = await fetch("/api/location/status", { cache: "no-store" });
      if (response.ok) {
        const payload = await response.json() as { mode?: string; location?: { country?: string; countryCode?: string } | null };
        setIpCountryName(payload.location?.country || payload.location?.countryCode || (payload.mode === "worldwide" ? "Worldwide" : null));
      }
      setQuery("");
      setSelected(null);
      setOpen(false);
    } finally {
      setApplying(false);
    }
  };

  const applyWorldwide = async () => {
    setApplying(true);
    try {
      // One atomic server preference write replaces the old city/GPS cookie.
      // Avoid DELETE + POST, which allowed an intermediate refresh to race.
      await setWorldwideLocation();
      setIpCountryName("Worldwide");
      setQuery("");
      setSelected(null);
      setOpen(false);
    } finally {
      setApplying(false);
    }
  };

  const apply = async () => {
    if (!selected) return;
    setApplying(true);
    await setManualLocation(selected);
    setApplying(false);
    setOpen(false);
    setQuery("");
    setSelected(null);
  };

  return (
    <div className="relative min-w-0 w-full sm:w-[148px] xl:w-[156px] 2xl:w-[176px] shrink-0">
      <div className="flex min-w-0 items-center gap-1">
        <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Choose your discovery location" className="inline-flex min-h-11 min-w-0 w-full shrink items-center justify-start gap-2 rounded-full border border-teal-100/80 bg-white/90 px-3 text-xs font-semibold text-teal-800 shadow-[0_1px_3px_rgba(15,118,110,0.08)] backdrop-blur transition hover:border-teal-200 hover:bg-teal-50 sm:text-sm">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span className="min-w-0 flex-1 whitespace-normal break-words text-left leading-4" title={activeLabel}>{activeLabel}</span>
        </button>
        {status !== "granted" ? (
          <button type="button" onClick={() => { setOpen(true); void requestLocation(); }} title="Use GPS location" aria-label="Use GPS location" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-primary-light)]">
            {status === "loading" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="fixed left-3 right-3 top-[calc(env(safe-area-inset-top)+76px)] z-[100] mx-auto w-auto max-w-[420px] max-h-[calc(100dvh-6rem-env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_36px_rgba(15,23,42,0.20)] md:absolute md:left-auto md:right-0 md:top-[calc(100%+10px)] md:max-h-[min(72vh,560px)] md:w-[min(380px,calc(100vw-2rem))]
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[var(--color-text)]">Set your discovery location</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">By default, your country is estimated from your network. GPS is optional and is used only when you choose it.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close location selector" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-slate-100"><X className="h-5 w-5" /></button>
          </div>
          <label className="sr-only" htmlFor="twimzi-discovery-location-search">Search city, state or country</label>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input id="twimzi-discovery-location-search" value={query} onChange={(event) => { setQuery(event.target.value); setSelected(null); }} placeholder="Search city, state or country…" autoComplete="off" className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-white pl-10 pr-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
          </div>
          <div className="mt-2 max-h-64 overflow-y-auto">
            {loading ? <p className="px-3 py-3 text-xs text-slate-500">Searching locations…</p> : null}
            {!loading && query.trim().length >= 2 && uniqueSuggestions.length === 0 ? <p className="px-3 py-3 text-xs text-slate-500">No matching locations found. Try another spelling.</p> : null}
            {query.trim().length >= 2 ? uniqueSuggestions.map((item) => (
              <button key={item.id} type="button" onClick={() => setSelected(item)} className={`flex min-h-11 w-full flex-col justify-center rounded-xl px-3 py-2.5 text-left transition hover:bg-teal-50 ${selected?.id === item.id ? "bg-teal-50 ring-1 ring-teal-200" : ""}`}>
                <span className="block text-sm font-semibold text-slate-800">{item.label}</span>
                <span className="mt-0.5 block text-[11px] capitalize text-slate-500">{item.level}</span>
              </button>
            )) : null}
          </div>
          {gpsFeedback ? <p role={status === "denied" || status === "unavailable" || status === "timeout" || status === "error" ? "alert" : "status"} className={`mt-3 rounded-xl px-3 py-2 text-xs leading-5 ${status === "granted" ? "bg-emerald-50 text-emerald-800" : status === "denied" || status === "unavailable" || status === "timeout" || status === "error" ? "bg-amber-50 text-amber-900" : "bg-teal-50 text-teal-800"}`}>{gpsFeedback}</p> : null}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" disabled={applying} onClick={() => void returnToCountryDefault()} className="min-h-11 rounded-xl border border-slate-200 px-2 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Use my country</button>
            <button type="button" disabled={applying} onClick={() => void applyWorldwide()} className="min-h-11 rounded-xl border border-teal-200 px-2 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50">Worldwide</button>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={!selected || applying} onClick={() => void apply()} className="min-h-11 flex-1 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{applying ? "Applying…" : "Apply location"}</button>
            <button type="button" onClick={() => { setQuery(""); setSelected(null); void requestLocation(); }} className="min-h-11 rounded-xl border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-text-secondary)]">Use GPS</button>
          </div>
          <p className="mt-3 text-[11px] leading-4 text-[var(--color-text-muted)]">Your location preference is saved in this browser until you change it. If you choose GPS, coordinates are sent to geocoding providers to identify your city and region; Twimzi does not store your raw IP for discovery.</p>
          {manualLocation || status === "granted" ? (
            <button type="button" onClick={() => { void clearLocation(); setOpen(false); }} className="mt-2 text-xs font-semibold text-[var(--color-text-secondary)] underline underline-offset-2 hover:text-[var(--color-primary)]">Clear location and return to default discovery</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
