-- Reusable, country-disambiguated counts and related-business results for public profile pages.

CREATE INDEX IF NOT EXISTS business_branches_public_city_state_country_idx
  ON public.business_branches (lower(city), lower(state), lower(country), business_id)
  WHERE is_active IS TRUE AND deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.get_public_location_hub_counts(
  p_city text,
  p_state text,
  p_country text,
  p_business_type text DEFAULT NULL
)
RETURNS TABLE(
  location_count bigint,
  category_count bigint,
  city_country_count bigint,
  city_state_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  WITH location_businesses AS (
    SELECT DISTINCT b.id, b.business_type
    FROM public.business_branches br
    JOIN public.businesses b ON b.id = br.business_id
    WHERE br.is_active IS TRUE
      AND br.deleted_at IS NULL
      AND b.is_active IS TRUE
      AND b.deleted_at IS NULL
      AND b.business_status = 'approved'::public.business_status
      AND lower(trim(br.city)) = lower(trim(p_city))
      AND lower(trim(br.state)) = lower(trim(p_state))
      AND lower(trim(br.country)) = lower(trim(p_country))
  ),
  city_geographies AS (
    SELECT
      count(DISTINCT lower(trim(br.country)))::bigint AS countries,
      count(DISTINCT lower(trim(br.state)))::bigint AS states
    FROM public.business_branches br
    JOIN public.businesses b ON b.id = br.business_id
    WHERE br.is_active IS TRUE
      AND br.deleted_at IS NULL
      AND b.is_active IS TRUE
      AND b.deleted_at IS NULL
      AND b.business_status = 'approved'::public.business_status
      AND lower(trim(br.city)) = lower(trim(p_city))
  )
  SELECT
    count(*)::bigint AS location_count,
    count(*) FILTER (
      WHERE nullif(trim(p_business_type), '') IS NOT NULL
        AND lower(trim(location_businesses.business_type)) = lower(trim(p_business_type))
    )::bigint AS category_count,
    city_geographies.countries,
    city_geographies.states
  FROM location_businesses
  CROSS JOIN city_geographies
  GROUP BY city_geographies.countries, city_geographies.states;
$function$;

CREATE OR REPLACE FUNCTION public.get_public_related_businesses(
  p_business_id uuid,
  p_limit integer DEFAULT 4
)
RETURNS TABLE(
  id uuid,
  business_name text,
  slug text,
  business_type text,
  city text,
  state text,
  country text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  WITH target AS (
    SELECT br.city, br.state, br.country, b.business_type
    FROM public.businesses b
    JOIN public.business_branches br ON br.business_id = b.id
    WHERE b.id = p_business_id
      AND b.is_active IS TRUE
      AND b.deleted_at IS NULL
      AND b.business_status = 'approved'::public.business_status
      AND br.is_active IS TRUE
      AND br.deleted_at IS NULL
    ORDER BY br.is_head_office DESC, br.updated_at DESC
    LIMIT 1
  ),
  candidates AS (
    SELECT
      b.id, b.business_name, b.slug, b.business_type,
      br.city, br.state, br.country,
      b.is_featured, b.priority_score, b.updated_at,
      row_number() OVER (
        PARTITION BY b.id
        ORDER BY br.is_head_office DESC, br.updated_at DESC
      ) AS branch_rank
    FROM target t
    JOIN public.business_branches br
      ON lower(trim(br.city)) = lower(trim(t.city))
      AND lower(trim(br.state)) = lower(trim(t.state))
      AND lower(trim(br.country)) = lower(trim(t.country))
    JOIN public.businesses b ON b.id = br.business_id
    WHERE b.id <> p_business_id
      AND b.is_active IS TRUE
      AND b.deleted_at IS NULL
      AND b.business_status = 'approved'::public.business_status
      AND br.is_active IS TRUE
      AND br.deleted_at IS NULL
      AND (
        nullif(trim(t.business_type), '') IS NULL
        OR lower(trim(b.business_type)) = lower(trim(t.business_type))
      )
  )
  SELECT id, business_name, slug, business_type, city, state, country
  FROM candidates
  WHERE branch_rank = 1
  ORDER BY is_featured DESC, priority_score DESC, updated_at DESC, business_name
  LIMIT greatest(1, least(coalesce(p_limit, 4), 8));
$function$;

GRANT EXECUTE ON FUNCTION public.get_public_location_hub_counts(text, text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_related_businesses(uuid, integer) TO anon, authenticated, service_role;
