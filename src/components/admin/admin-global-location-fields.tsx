"use client";

import { useState } from "react";
import { GlobalLocationFields } from "@/components/location/global-location-fields";

type Props = { city: string; state: string; country: string };

export default function AdminGlobalLocationFields({ city: initialCity, state: initialState, country: initialCountry }: Props) {
  const [city, setCity] = useState(initialCity);
  const [state, setState] = useState(initialState);
  const [country, setCountry] = useState(initialCountry || "India");
  const [countryCode, setCountryCode] = useState("IN");
  const [admin1Id, setAdmin1Id] = useState("");
  const [cityId, setCityId] = useState("");

  return (
    <>
      <GlobalLocationFields
        city={city}
        state={state}
        country={country}
        onCityChange={(value) => { setCity(value); setCityId(""); }}
        onStateChange={(value) => { setState(value); setAdmin1Id(""); setCityId(""); }}
        onCountryChange={(value) => { setCountry(value); setState(""); setCity(""); setAdmin1Id(""); setCityId(""); }}
        onCountryCodeChange={setCountryCode}
        onCitySelect={(value) => { setCityId(value?.geonameId ? String(value.geonameId) : ""); if (value?.admin1Id) setAdmin1Id(value.admin1Id); }}
        onAdmin1Select={(value) => setAdmin1Id(value ?? "")}
      />
      <input type="hidden" name="city" value={city} />
      <input type="hidden" name="state" value={state} />
      <input type="hidden" name="country" value={country} />
      <input type="hidden" name="location_country_code" value={countryCode} />
      <input type="hidden" name="location_admin1_id" value={admin1Id} />
      <input type="hidden" name="location_city_geoname_id" value={cityId} />
    </>
  );
}
