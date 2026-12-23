# Twimzi browser push notifications

## What is included
- An opt-in prompt shown after a visitor has spent time on the site. The native browser permission dialog is requested only after the visitor clicks **Enable updates**.
- A service worker that displays Twimzi notifications and opens only same-origin destinations.
- Server-managed subscriptions with a hashed, first-party consent token. Raw browser endpoints and keys are never exposed to public database roles.
- Super Admin campaigns for all opted-in visitors or registered-account subscribers, with accepted, failed and click counters.
- Expired push endpoints are disabled automatically.

## Required configuration

1. Generate a VAPID key pair using a trusted local environment:
   `npx web-push generate-vapid-keys`
2. Add the public key to the website hosting environment:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = VAPID public key
3. Add these secrets in Supabase Dashboard → Edge Functions → Secrets:
   - `VAPID_PUBLIC_KEY` = same public key
   - `VAPID_PRIVATE_KEY` = private key (never add to Git or a NEXT_PUBLIC variable)
   - `VAPID_SUBJECT` = `mailto:support@twimzi.com`
4. Ensure the website server environment has `SUPABASE_SERVICE_ROLE_KEY`. It is server-only and must never use a `NEXT_PUBLIC_` prefix.
5. Apply the migration in `supabase/migrations/20261224010000_web_push_notifications.sql`.
6. Deploy the Edge Function with JWT verification disabled because it performs its own service-role bearer-secret check:
   `supabase functions deploy send-web-push --no-verify-jwt`
   The function accepts only the server-side service-role bearer key. Never call it directly from a browser.
7. Deploy the website branch after the migration, function and environment variables are configured.

## Consent and platform notes
- No automatic native permission request occurs on page load.
- Visitors can dismiss the invitation; it is suppressed for 30 days.
- Visitors can also revoke permission from their browser/site settings.
- Web Push requires HTTPS. Some iPhone/iPad versions support web push only for web apps added to the Home Screen; unsupported browsers will not see the opt-in card.
- Only people who explicitly grant permission are stored as subscribers. The `registered` audience excludes anonymous visitors.
- Delivery acceptance is not a guarantee that a notification was displayed. Click counts are recorded when a notification is opened.
