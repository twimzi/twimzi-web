-- Repair production diagnostics and service schema drift without changing auth flows.
-- Public browser diagnostics intentionally use a NULL profile_id; identity is not required
-- to record aggregate acquisition and UX events.

DROP POLICY IF EXISTS registration_audit_anon_insert ON public.registration_audit_events;
CREATE POLICY registration_audit_anon_insert
ON public.registration_audit_events
FOR INSERT TO anon
WITH CHECK (
  profile_id IS NULL
  AND (http_status IS NULL OR http_status BETWEEN 100 AND 599)
);

DROP POLICY IF EXISTS registration_audit_authenticated_insert ON public.registration_audit_events;
CREATE POLICY registration_audit_authenticated_insert
ON public.registration_audit_events
FOR INSERT TO authenticated
WITH CHECK (
  (profile_id IS NULL OR profile_id = (SELECT auth.uid()))
  AND (http_status IS NULL OR http_status BETWEEN 100 AND 599)
);

-- The client-side services dashboard already supports these fields; production schema
-- was missing them, causing 42703 on every services list query.
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS pricing_type text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS thumbnail_url text;

ALTER TABLE public.services
  DROP CONSTRAINT IF EXISTS services_pricing_type_check;

ALTER TABLE public.services
  ADD CONSTRAINT services_pricing_type_check
  CHECK (pricing_type IN ('fixed','starting_from','free','price_on_request','negotiable','not_applicable'));

-- Public handles are intended to support the hyphenated format shown in the UI.
CREATE OR REPLACE FUNCTION public.is_valid_business_handle(handle text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT handle IS NOT NULL
    AND length(handle) BETWEEN 3 AND 30
    AND handle ~ '^[a-z0-9_-]+$';
$function$;

-- Keep the public event allow-list explicit and add the registration step event.
DROP POLICY IF EXISTS analytics_public_web_step_completed_insert ON public.analytics_events;
CREATE POLICY analytics_public_web_step_completed_insert
ON public.analytics_events
FOR INSERT TO anon
WITH CHECK (
  event_name = 'business_registration_step_completed'
  AND platform = 'web'
  AND device_type IN ('desktop','mobile','tablet')
  AND profile_id IS NULL
  AND business_id IS NULL
  AND entity_type IS NULL
  AND entity_id IS NULL
  AND app_version IS NULL
  AND ip_address IS NULL
  AND user_agent IS NULL
  AND jsonb_typeof(metadata) = 'object'
  AND octet_length(metadata::text) <= 2048
  AND metadata ? 'session_id'
  AND metadata ? 'path'
  AND (metadata->>'session_id') ~ '^[0-9a-fA-F-]{36}$'
  AND length(metadata->>'path') BETWEEN 1 AND 200
);
