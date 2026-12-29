"use client";

import { useState } from "react";
import { GlobalLocationFields } from "@/components/location/global-location-fields";

type Props = {
  initialCity?: string | null;
  initialState?: string | null;
  initialCountry?: string | null;
  initialCountryCode?: string | null;
  initialAdmin1Id?: string | null;
  initialCityGeonameId?: number | null;
};

export function EditorialLocationFields({
  initialCity = "",
  initialState = "",
  initialCountry = "",
  initialCountryCode = "",
  initialAdmin1Id = null,
  initialCityGeonameId = null,
}: Props) {
  const [enabled, setEnabled] = useState(Boolean(initialCity || initialState || initialCountry || initialCountryCode));
  const [city, setCity] = useState(initialCity || "");
  const [state, setState] = useState(initialState || "");
  const [country, setCountry] = useState(initialCountry || "");
  const [countryCode, setCountryCode] = useState(initialCountryCode || "IN");
  const [admin1Id, setAdmin1Id] = useState(initialAdmin1Id || "");
  const [cityGeonameId, setCityGeonameId] = useState(initialCityGeonameId ? String(initialCityGeonameId) : "");

  return (
    <fieldset className="rounded-xl border border-[var(--color-border)] p-4">
      <legend className="px-1 text-sm font-bold">Editorial location (optional)</legend>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
          className="h-4 w-4 rounded border-slate-300"
        />
        Associate this article with a real city, region and country
      </label>
      {enabled ? (
        <div className="mt-4">
          <GlobalLocationFields
            city={city}
            state={state}
            country={country}
            onCityChange={setCity}
            onStateChange={setState}
            onCountryChange={setCountry}
            onCountryCodeChange={setCountryCode}
            onCitySelect={(value) => {
              setCityGeonameId(value ? String(value.geonameId) : "");
              if (value?.admin1Id) setAdmin1Id(value.admin1Id);
              else setAdmin1Id("");
            }}
            onAdmin1Select={(value) => setAdmin1Id(value ?? "")}
          />
        </div>
      ) : null}
      <input type="hidden" name="location_city" value={enabled ? city : ""} />
      <input type="hidden" name="location_state" value={enabled ? state : ""} />
      <input type="hidden" name="location_country" value={enabled ? country : ""} />
      <input type="hidden" name="location_country_code" value={enabled ? countryCode : ""} />
      <input type="hidden" name="location_admin1_id" value={enabled ? admin1Id : ""} />
      <input type="hidden" name="location_city_geoname_id" value={enabled ? cityGeonameId : ""} />
      <p className="mt-3 text-xs text-[var(--color-text-muted)]">
        Use the verified location selector. Global articles can remain unassigned; no location pages or listings are created by adding this metadata.
      </p>
    </fieldset>
  );
}
