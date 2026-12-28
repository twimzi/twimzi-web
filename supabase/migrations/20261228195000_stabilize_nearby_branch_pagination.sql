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
      2.0 * 6371000.0 * asin(
        least(1.0, sqrt(
          power(sin(radians(br.latitude - p_latitude) / 2.0), 2) +
          cos(radians(p_latitude)) * cos(radians(br.latitude)) *
          power(sin(radians(br.longitude - p_longitude) / 2.0), 2)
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


-- The directory, search and category RPCs also need a unique final sort key.
-- Stable offset pagination: append the unique business id to the existing sort.
CREATE OR REPLACE FUNCTION public.get_public_businesses(p_search text DEFAULT NULL::text, p_limit integer DEFAULT 24, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, business_code character varying, business_name text, slug text, description text, business_type text, business_type_id uuid, logo_media_id uuid, cover_media_id uuid, website text, established_year integer, verification_status verification_status, business_status business_status, average_rating numeric, total_reviews integer, total_followers integer, total_views bigint, public_handle text, share_url text, profile_completion smallint, is_featured boolean, featured_until timestamp with time zone, boost_until timestamp with time zone, priority_score integer, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
    select
        b.id,
        b.business_code,
        b.business_name,
        b.slug,
        b.description,
        b.business_type,
        b.business_type_id,
        b.logo_media_id,
        b.cover_media_id,
        b.website,
        b.established_year,
        b.verification_status,
        b.business_status,
        b.average_rating,
        b.total_reviews,
        b.total_followers,
        b.total_views,
        b.public_handle,
        b.share_url,
        b.profile_completion,
        b.is_featured,
        b.featured_until,
        b.boost_until,
        b.priority_score,
        b.created_at,
        b.updated_at
    from public.businesses as b
    where
        b.is_active = true
        and b.deleted_at is null
        and b.business_status = 'approved'::business_status
        and (
            nullif(trim(p_search), '') is null
            or b.business_name ilike '%' || trim(p_search) || '%'
            or b.business_type ilike '%' || trim(p_search) || '%'
            or coalesce(b.description, '') ilike '%' || trim(p_search) || '%'
        )
    order by
        coalesce(b.is_featured, false) desc,
        coalesce(b.priority_score, 0) desc,
        coalesce(b.total_followers, 0) desc,
        b.business_name asc,
        b.id asc
    limit least(greatest(coalesce(p_limit, 24), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0);
$function$


-- Stable offset pagination: append the unique business id to the existing sort.
CREATE OR REPLACE FUNCTION public.get_public_businesses_by_category(p_category_id uuid, p_search text DEFAULT NULL::text, p_limit integer DEFAULT 60, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, business_code character varying, business_name text, slug text, description text, business_type text, business_type_id uuid, logo_media_id uuid, cover_media_id uuid, website text, established_year integer, verification_status verification_status, business_status business_status, average_rating numeric, total_reviews integer, total_followers integer, total_views bigint, public_handle text, share_url text, profile_completion smallint, is_featured boolean, featured_until timestamp with time zone, boost_until timestamp with time zone, priority_score integer, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  select distinct
    b.id, b.business_code, b.business_name, b.slug, b.description,
    b.business_type, b.business_type_id, b.logo_media_id, b.cover_media_id,
    b.website, b.established_year, b.verification_status, b.business_status,
    b.average_rating, b.total_reviews, b.total_followers, b.total_views,
    b.public_handle, b.share_url, b.profile_completion, b.is_featured,
    b.featured_until, b.boost_until, b.priority_score, b.created_at, b.updated_at
  from public.businesses b
  join public.categories c
    on c.id = p_category_id
   and c.is_active = true
   and c.is_searchable = true
   and c.deleted_at is null
  left join public.business_categories bc
    on bc.business_id = b.id
   and bc.category_id = c.id
   and bc.is_active = true
   and bc.deleted_at is null
  where b.is_active = true
    and b.deleted_at is null
    and b.business_status = 'approved'::business_status
    and (
      bc.id is not null
      or b.business_type_id = c.id
      or lower(coalesce(b.business_type, '')) in
         (lower(c.category_name), lower(c.category_code), lower(coalesce(c.slug, '')))
      or (
        lower(c.category_code) in ('wholesale', 'retail')
        and lower(coalesce(b.business_type, '')) in ('trader', 'trading', 'merchant', 'wholesaler', 'retailer')
      )
      or (
        lower(c.category_code) in ('manufacturing', 'industrial')
        and lower(coalesce(b.business_type, '')) in ('manufacturer', 'manufacturing', 'factory')
      )
      or (
        lower(c.category_code) = 'other'
        and lower(coalesce(b.business_type, '')) = 'other'
      )
      or (
        lower(c.category_code) = 'agriculture'
        and (
          lower(coalesce(b.business_name, '')) like '%agro%'
          or lower(coalesce(b.description, '')) like '%agricultur%'
          or lower(coalesce(b.description, '')) like '%farm%'
          or lower(coalesce(b.description, '')) like '%tractor%'
        )
      )
    )
    and (
      nullif(trim(p_search), '') is null
      or b.business_name ilike '%' || trim(p_search) || '%'
      or coalesce(b.description, '') ilike '%' || trim(p_search) || '%'
      or coalesce(b.business_type, '') ilike '%' || trim(p_search) || '%'
      or coalesce(b.slug, '') ilike '%' || trim(p_search) || '%'
      or coalesce(b.public_handle, '') ilike '%' || trim(p_search) || '%'
    )
  order by b.is_featured desc nulls last, b.priority_score desc nulls last, b.business_name asc,
  b.id asc
  limit greatest(1, least(coalesce(p_limit, 60), 100))
  offset greatest(coalesce(p_offset, 0), 0);
$function$


-- Stable offset pagination: append the unique business id to the existing sort.
CREATE OR REPLACE FUNCTION public.get_public_businesses_by_category_and_location(p_category_id uuid, p_search text DEFAULT NULL::text, p_location text DEFAULT NULL::text, p_limit integer DEFAULT 24, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, business_code character varying, business_name text, slug text, description text, business_type text, business_type_id uuid, logo_media_id uuid, cover_media_id uuid, website text, established_year integer, verification_status verification_status, business_status business_status, average_rating numeric, total_reviews integer, total_followers integer, total_views bigint, public_handle text, share_url text, profile_completion smallint, is_featured boolean, featured_until timestamp with time zone, boost_until timestamp with time zone, priority_score integer, created_at timestamp with time zone, updated_at timestamp with time zone, city text, state text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT DISTINCT
    b.id, b.business_code, b.business_name, b.slug, b.description,
    b.business_type, b.business_type_id, b.logo_media_id, b.cover_media_id,
    b.website, b.established_year, b.verification_status, b.business_status,
    b.average_rating, b.total_reviews, b.total_followers, b.total_views,
    b.public_handle, b.share_url, b.profile_completion, b.is_featured,
    b.featured_until, b.boost_until, b.priority_score, b.created_at, b.updated_at,
    br.city, br.state
  FROM public.businesses b
  JOIN public.categories c
    ON c.id = p_category_id
   AND c.is_active = true
   AND c.is_searchable = true
   AND c.deleted_at IS NULL
  LEFT JOIN public.business_categories bc
    ON bc.business_id = b.id
   AND bc.category_id = c.id
   AND bc.is_active = true
   AND bc.deleted_at IS NULL
  LEFT JOIN LATERAL (
    SELECT bb.city, bb.state, bb.country, bb.postal_code
    FROM public.business_branches bb
    WHERE bb.business_id = b.id
      AND bb.is_active = true
      AND bb.deleted_at IS NULL
    ORDER BY bb.is_head_office DESC, bb.created_at ASC, bb.id ASC
    LIMIT 1
  ) br ON true
  WHERE b.is_active = true
    AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND (
      bc.id IS NOT NULL
      OR b.business_type_id = c.id
      OR lower(coalesce(b.business_type, '')) IN
         (lower(c.category_name), lower(c.category_code), lower(coalesce(c.slug, '')))
      OR (
        lower(c.category_code) IN ('wholesale', 'retail')
        AND lower(coalesce(b.business_type, '')) IN ('trader', 'trading', 'merchant', 'wholesaler', 'retailer')
      )
      OR (
        lower(c.category_code) IN ('manufacturing', 'industrial')
        AND lower(coalesce(b.business_type, '')) IN ('manufacturer', 'manufacturing', 'factory')
      )
      OR (
        lower(c.category_code) = 'other'
        AND lower(coalesce(b.business_type, '')) = 'other'
      )
      OR (
        lower(c.category_code) = 'agriculture'
        AND (
          lower(coalesce(b.business_name, '')) LIKE '%agro%'
          OR lower(coalesce(b.description, '')) LIKE '%agricultur%'
          OR lower(coalesce(b.description, '')) LIKE '%farm%'
          OR lower(coalesce(b.description, '')) LIKE '%tractor%'
        )
      )
    )
    AND (
      nullif(trim(p_search), '') IS NULL
      OR b.business_name ILIKE '%' || trim(p_search) || '%'
      OR coalesce(b.description, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(b.business_type, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(b.slug, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(b.public_handle, '') ILIKE '%' || trim(p_search) || '%'
    )
    AND (
      nullif(trim(p_location), '') IS NULL
      OR coalesce(br.city, '') ILIKE '%' || trim(p_location) || '%'
      OR coalesce(br.state, '') ILIKE '%' || trim(p_location) || '%'
      OR coalesce(br.country, '') ILIKE '%' || trim(p_location) || '%'
      OR coalesce(br.postal_code, '') ILIKE '%' || trim(p_location) || '%'
    )
  ORDER BY b.is_featured DESC NULLS LAST,
           b.priority_score DESC NULLS LAST,
           b.business_name ASC,
           b.id ASC
  LIMIT greatest(1, least(coalesce(p_limit, 24), 100))
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$


-- Stable offset pagination: append the unique business id to the existing sort.
CREATE OR REPLACE FUNCTION public.get_public_businesses_with_location(p_search text DEFAULT NULL::text, p_location text DEFAULT NULL::text, p_limit integer DEFAULT 24, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, business_code character varying, business_name text, slug text, description text, business_type text, business_type_id uuid, logo_media_id uuid, cover_media_id uuid, website text, established_year integer, verification_status verification_status, business_status business_status, average_rating numeric, total_reviews integer, total_followers integer, total_views bigint, public_handle text, share_url text, profile_completion smallint, is_featured boolean, featured_until timestamp with time zone, boost_until timestamp with time zone, priority_score integer, created_at timestamp with time zone, updated_at timestamp with time zone, address_line_1 text, address_line_2 text, landmark text, city text, state text, country text, postal_code character varying, latitude double precision, longitude double precision)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    b.id, b.business_code, b.business_name, b.slug, b.description,
    b.business_type, b.business_type_id, b.logo_media_id, b.cover_media_id,
    b.website, b.established_year, b.verification_status, b.business_status,
    b.average_rating, b.total_reviews, b.total_followers, b.total_views,
    b.public_handle, b.share_url, b.profile_completion, b.is_featured,
    b.featured_until, b.boost_until, b.priority_score, b.created_at, b.updated_at,
    br.address_line_1, br.address_line_2, br.landmark, br.city, br.state,
    br.country, br.postal_code, br.latitude, br.longitude
  FROM public.businesses b
  LEFT JOIN LATERAL (
    SELECT bb.address_line_1, bb.address_line_2, bb.landmark, bb.city,
           bb.state, bb.country, bb.postal_code, bb.latitude, bb.longitude
    FROM public.business_branches bb
    WHERE bb.business_id = b.id
      AND bb.is_active = true
      AND bb.deleted_at IS NULL
    ORDER BY bb.is_head_office DESC, bb.created_at ASC, bb.id ASC
    LIMIT 1
  ) br ON true
  WHERE b.is_active = true
    AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND (
      nullif(trim(p_search), '') IS NULL
      OR b.business_name ILIKE '%' || trim(p_search) || '%'
      OR b.business_type ILIKE '%' || trim(p_search) || '%'
      OR coalesce(b.description, '') ILIKE '%' || trim(p_search) || '%'
    )
    AND (
      nullif(trim(p_location), '') IS NULL
      OR coalesce(br.city, '') ILIKE '%' || trim(p_location) || '%'
      OR coalesce(br.state, '') ILIKE '%' || trim(p_location) || '%'
      OR coalesce(br.country, '') ILIKE '%' || trim(p_location) || '%'
      OR coalesce(br.postal_code, '') ILIKE '%' || trim(p_location) || '%'
    )
  ORDER BY coalesce(b.is_featured, false) DESC,
           coalesce(b.priority_score, 0) DESC,
           coalesce(b.total_followers, 0) DESC,
           b.business_name ASC,
           b.id ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$

