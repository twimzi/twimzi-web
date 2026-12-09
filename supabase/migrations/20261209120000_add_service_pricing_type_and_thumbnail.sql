-- Add explicit pricing semantics and an optional service cover image.
-- Existing service prices remain unchanged and default to fixed pricing.
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS pricing_type text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS thumbnail_url text;

ALTER TABLE public.services
  DROP CONSTRAINT IF EXISTS services_pricing_type_check;

ALTER TABLE public.services
  ADD CONSTRAINT services_pricing_type_check
  CHECK (pricing_type IN (
    'fixed',
    'starting_from',
    'free',
    'price_on_request',
    'negotiable',
    'not_applicable'
  ));

-- Extend the existing public directory RPC without changing its visibility rules.
DROP FUNCTION IF EXISTS public.get_public_services(text, integer, integer);

CREATE FUNCTION public.get_public_services(
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  business_id uuid,
  business_name text,
  business_slug text,
  service_code character varying,
  service_name text,
  slug text,
  short_description text,
  description text,
  duration_minutes integer,
  price numeric,
  pricing_type text,
  thumbnail_url text,
  booking_required boolean,
  home_service_available boolean,
  service_radius_km numeric,
  is_featured boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    s.id,
    s.business_id,
    b.business_name::text,
    b.slug::text,
    s.service_code,
    s.service_name,
    s.slug,
    s.short_description,
    s.description,
    s.duration_minutes,
    s.price,
    s.pricing_type,
    s.thumbnail_url,
    s.booking_required,
    s.home_service_available,
    s.service_radius_km,
    s.is_featured,
    s.created_at,
    s.updated_at
  FROM public.services s
  INNER JOIN public.businesses b ON b.id = s.business_id
  WHERE s.is_active = true
    AND s.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND (
      nullif(trim(p_search), '') IS NULL
      OR s.service_name ILIKE '%' || trim(p_search) || '%'
      OR coalesce(s.short_description, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(s.description, '') ILIKE '%' || trim(p_search) || '%'
      OR b.business_name ILIKE '%' || trim(p_search) || '%'
    )
  ORDER BY s.is_featured DESC, s.service_name ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 24), 1), 100)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$function$;

GRANT EXECUTE ON FUNCTION public.get_public_services(text, integer, integer)
  TO anon, authenticated, service_role;
