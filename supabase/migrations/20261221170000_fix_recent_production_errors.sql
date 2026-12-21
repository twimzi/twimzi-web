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

-- The Super Admin Data Reports page requests this paginated RPC, but it was
-- missing from production. Keep it read-only and restricted to Super Admins.
CREATE OR REPLACE FUNCTION public.admin_get_businesses(
  p_search text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_limit integer DEFAULT 500,
  p_offset integer DEFAULT 0
)
RETURNS SETOF public.businesses
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT b.*
  FROM public.businesses AS b
  WHERE b.deleted_at IS NULL
    AND (p_status IS NULL OR b.business_status::text = p_status)
    AND (
      NULLIF(trim(p_search), '') IS NULL
      OR b.business_name ILIKE '%' || trim(p_search) || '%'
      OR COALESCE(b.legal_name, '') ILIKE '%' || trim(p_search) || '%'
      OR COALESCE(b.email::text, '') ILIKE '%' || trim(p_search) || '%'
      OR COALESCE(b.phone, '') ILIKE '%' || trim(p_search) || '%'
    )
  ORDER BY b.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 500), 1), 1000)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_businesses(text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_businesses(text, text, integer, integer) TO authenticated;
