-- Keep offset pagination deterministic when branches share the same distance and business name.
-- This replaces the existing RPC definition; it does not create a parallel discovery function.
CREATE OR REPLACE FUNCTION public.get_nearby_public_business_branches(
  p_latitude double precision,
  p_longitude double precision,
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 30,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  business_id uuid,
  business_name text,
  business_slug text,
  logo_media_id uuid,
  branch_id uuid,
  branch_name text,
  branch_type text,
  city text,
  state text,
  country text,
  latitude double precision,
  longitude double precision,
  distance_meters double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    b.id,
    b.business_name,
    b.slug,
    b.logo_media_id,
    br.id,
    coalesce(nullif(br.branch_name, ''), b.business_name),
    br.branch_type,
    br.city,
    br.state,
    br.country,
    br.latitude,
    br.longitude,
    (
      6371000.0 * acos(
        least(1.0, greatest(-1.0,
          cos(radians(p_latitude)) * cos(radians(br.latitude)) *
          cos(radians(br.longitude) - radians(p_longitude)) +
          sin(radians(p_latitude)) * sin(radians(br.latitude))
        ))
      )
    )::double precision
  FROM public.business_branches br
  JOIN public.businesses b ON b.id = br.business_id
  WHERE p_latitude BETWEEN -90 AND 90
    AND p_longitude BETWEEN -180 AND 180
    AND br.latitude BETWEEN -90 AND 90
    AND br.longitude BETWEEN -180 AND 180
    AND br.is_active = true
    AND br.deleted_at IS NULL
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND (
      nullif(trim(p_search), '') IS NULL
      OR b.business_name ILIKE '%' || trim(p_search) || '%'
      OR coalesce(br.branch_name, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(br.city, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(b.business_type, '') ILIKE '%' || trim(p_search) || '%'
    )
  ORDER BY 13 ASC, b.business_name ASC, br.id ASC
  LIMIT least(greatest(coalesce(p_limit, 30), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;
