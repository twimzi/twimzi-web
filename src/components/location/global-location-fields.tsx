"use client";

import { useEffect, useMemo, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Country = { iso2: string; name: string };
type Admin1 = { id: string; name: string; normalized_name: string };
type City = { geoname_id: number; name: string; admin1_id: string | null };

type Props = {
  city: string;
  state: string;
  country: string;
  onCityChange: (value: string) => void;
  onStateChange: (value: string) => void;
  onCountryChange: (value: string) => void;
  onCountryCodeChange: (value: string) => void;
  onCitySelect: (value: { geonameId: number; admin1Id: string | null } | null) => void;
  onAdmin1Select: (value: string | null) => void;
};

const fieldClass = "min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10";

export function GlobalLocationFields({ city, state, country, onCityChange, onStateChange, onCountryChange, onCountryCodeChange, onCitySelect, onAdmin1Select }: Props) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [admin1, setAdmin1] = useState<Admin1[]>([]);
  const [suggestions, setSuggestions] = useState<City[]>([]);
  const [loading, setLoading] = useState(false);
  const [countryCode, setCountryCode] = useState("IN");

  useEffect(() => {
    let active = true;
    void createSupabaseBrowserClient().from("location_countries").select("iso2,name").order("name")
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        const rows = data as Country[];
        setCountries(rows);
        const selected = rows.find((item) => item.name.toLowerCase() === country.trim().toLowerCase());
        if (selected) { setCountryCode(selected.iso2); onCountryCodeChange(selected.iso2); }
      });
    return () => { active = false; };
  }, [country, onCountryCodeChange]);

  useEffect(() => {
    let active = true;
    void createSupabaseBrowserClient().from("location_admin1").select("id,name,normalized_name")
      .eq("country_code", countryCode).order("name").then(({ data, error }) => {
        if (active && !error && data) setAdmin1(data as Admin1[]);
      });
    return () => { active = false; };
  }, [countryCode]);

  const selectedAdmin = useMemo(() => admin1.find((item) => item.name.toLowerCase() === state.trim().toLowerCase()), [admin1, state]);

  useEffect(() => {
    const query = city.trim();
    if (query.length < 2) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        let request = createSupabaseBrowserClient().from("location_cities").select("geoname_id,name,admin1_id")
          .eq("country_code", countryCode).ilike("name", query + "%").order("name").limit(15);
        if (selectedAdmin) request = request.eq("admin1_id", selectedAdmin.id);
        const { data, error } = await request;
        if (active && !error && data) setSuggestions(data as City[]);
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [city, countryCode, selectedAdmin]);

  const chooseCity = (item: City) => {
    onCityChange(item.name);
    onCitySelect({ geonameId: item.geoname_id, admin1Id: item.admin1_id });
    const region = admin1.find((entry) => entry.id === item.admin1_id);
    if (region) onStateChange(region.name);
    setSuggestions([]);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="city" className="mb-2 block text-sm font-semibold">City *</label>
          <div className="relative">
            <input id="city" value={city} onChange={(event) => { onCityChange(event.target.value); onCitySelect(null); if (event.target.value.trim().length < 2) setSuggestions([]); }} placeholder="Start typing a city" required autoComplete="address-level2" className={fieldClass} />
            {suggestions.length > 0 && (
              <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[var(--color-border)] bg-white p-1 shadow-xl">
                {suggestions.map((item) => {
                  const region = admin1.find((entry) => entry.id === item.admin1_id);
                  return <button key={item.geoname_id} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => chooseCity(item)} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-teal-50">
                    <span className="block font-medium">{item.name}</span>
                    {region ? <span className="text-xs text-[var(--color-text-muted)]">{region.name}</span> : null}
                  </button>;
                })}
              </div>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{loading ? "Searching the global location master…" : "Choose a suggested city or enter a locality manually."}</p>
        </div>
        <div>
          <label htmlFor="state" className="mb-2 block text-sm font-semibold">State / Province / Region *</label>
          <input id="state" value={state} onChange={(event) => {
            const value = event.target.value;
            onStateChange(value);
            onAdmin1Select(admin1.find((item) => item.name.toLowerCase() === value.trim().toLowerCase())?.id ?? null);
            onCitySelect(null);
          }} placeholder="Punjab" required autoComplete="address-level1" className={fieldClass} list="twimzi-global-admin1" />
          <datalist id="twimzi-global-admin1">{admin1.map((item) => <option key={item.id} value={item.name} />)}</datalist>
        </div>
      </div>
      <div>
        <label htmlFor="country" className="mb-2 block text-sm font-semibold">Country *</label>
        <select id="country" value={countryCode} onChange={(event) => {
          const next = countries.find((item) => item.iso2 === event.target.value);
          setCountryCode(event.target.value);
          onCountryCodeChange(event.target.value);
          onCitySelect(null);
          onAdmin1Select(null);
          if (next) onCountryChange(next.name);
          onStateChange("");
          onCityChange("");
        }} required className={fieldClass}>
          {countries.length === 0 ? <option value="IN">India</option> : countries.map((item) => <option key={item.iso2} value={item.iso2}>{item.name}</option>)}
        </select>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          City reference data: <a href="https://www.geonames.org/" target="_blank" rel="noreferrer" className="underline">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>
        </p>
      </div>
    </div>
  );
}
