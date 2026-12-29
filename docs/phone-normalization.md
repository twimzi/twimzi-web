# Legacy phone normalization

Twimzi stores newly submitted business and profile phone numbers in E.164 format through the shared international phone control. Legacy values are not bulk-rewritten automatically.

## Dry run (default)

Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in a private local environment, then run:

```bash
npm run phone:normalize-legacy
```

The command reads phone fields from `business_branches`, `businesses`, `profiles` and `user_addresses`. It uses each branch's country code, the business head-office country, or the profile/address country when available. It reports aggregate counts only and never prints phone values.

## Apply (explicit triple guard)

Only after reviewing the dry-run summary:

```bash
ALLOW_LEGACY_PHONE_WRITE=true npm run phone:normalize-legacy -- --apply --confirm-production
```

The script updates only values that libphonenumber-js validates and can unambiguously format as E.164. It leaves invalid values, values without a reliable country, and extension numbers untouched for manual review. It never guesses a country and never converts currencies or alters unrelated contact/lead records. The `admin_contact_bank` table is deliberately excluded.

The script is dry-run by default. Never place service-role credentials in source control, chat, logs or screenshots.
