# Global location master data

Twimzi's reference tables are populated from:

- **Countries:** ISO 3166-1 alpha-2 country codes via the `datasets/country-list` project.
- **Administrative divisions and cities:** the `datasets/world-cities` catalogue, derived from GeoNames. It includes major cities (generally population above 15,000) and capitals, not every town, village or locality.
- **License and attribution:** GeoNames data is made available under Creative Commons Attribution 4.0 International (CC BY 4.0). Twimzi must retain attribution and link to https://www.geonames.org/ and https://creativecommons.org/licenses/by/4.0/. The world-cities project documents the GeoNames source and CC BY 4.0 license at https://github.com/datasets/world-cities.

The current import contains 250 country/territory rows (including Kosovo as an explicitly identified user-assigned code), 2,757 first-level administrative division rows and 34,313 city rows across 244 country/territory codes. Some source rows have no first-level division. These counts describe this snapshot, not guaranteed global completeness.

## Refresh

Run:

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-global-location-master.mjs
```

Use a server-side service-role key only in a secure local environment. Never commit it or expose it to browser code. The script is idempotent and upserts by ISO country code, country-scoped normalized division name, and GeoNames ID.

## Identity rules

- Country identity: ISO 3166-1 alpha-2 code.
- Administrative division identity: country code + normalized division name.
- City identity: GeoNames ID; city names are not globally unique.
- Existing branch address text is preserved. New nullable foreign-key columns link a branch to the selected country, division and city.
- Postal/ZIP codes are optional outside India; India's six-digit PIN validation remains in place.
- User-entered localities not found in this catalogue remain supported as text and are not silently added to the reference master.
