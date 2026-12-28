CREATE OR REPLACE FUNCTION public.get_public_business_locations_v2()
RETURNS TABLE(business_id uuid, city text, state text, country text, country_code text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT DISTINCT
    b.id AS business_id,
    NULLIF(trim(br.city), '') AS city,
    NULLIF(trim(br.state), '') AS state,
    NULLIF(trim(br.country), '') AS country,
    NULLIF(upper(trim(br.location_country_code)), '') AS country_code
  FROM public.business_branches br
  JOIN public.businesses b ON b.id = br.business_id
  WHERE br.is_active = true
    AND br.deleted_at IS NULL
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND NULLIF(trim(br.country), '') IS NOT NULL;
$function$;

GRANT EXECUTE ON FUNCTION public.get_public_business_locations_v2() TO anon, authenticated;
