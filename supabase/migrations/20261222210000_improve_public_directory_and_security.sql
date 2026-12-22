-- Improve public directory filtering and tighten two verified database findings.
-- This migration does not modify authentication, OTP, login, logout, or registration flows.

CREATE OR REPLACE FUNCTION public.get_public_businesses_by_category_and_location(
  p_category_id uuid,
  p_search text DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  business_code character varying,
  business_name text,
  slug text,
  description text,
  business_type text,
  business_type_id uuid,
  logo_media_id uuid,
  cover_media_id uuid,
  website text,
  established_year integer,
  verification_status public.verification_status,
  business_status public.business_status,
  average_rating numeric,
  total_reviews integer,
  total_followers integer,
  total_views bigint,
  public_handle text,
  share_url text,
  profile_completion smallint,
  is_featured boolean,
  featured_until timestamp with time zone,
  boost_until timestamp with time zone,
  priority_score integer,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  city text,
  state text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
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
    ORDER BY bb.is_head_office DESC, bb.created_at ASC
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
           b.business_name ASC
  LIMIT greatest(1, least(coalesce(p_limit, 24), 100))
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;

REVOKE ALL ON FUNCTION public.get_public_businesses_by_category_and_location(uuid, text, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_businesses_by_category_and_location(uuid, text, text, integer, integer)
  TO anon, authenticated, service_role;

-- The directory's Super Admin user list must never be callable by anonymous visitors.
-- Authenticated callers still pass the existing is_super_admin() check inside the function.
REVOKE EXECUTE ON FUNCTION public.admin_get_users(text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_users(text, integer, integer) TO authenticated, service_role;

-- Avoid per-row auth.uid() evaluation without changing story ownership rules.
DROP POLICY IF EXISTS business_stories_insert_owner ON public.business_stories;
CREATE POLICY business_stories_insert_owner
ON public.business_stories
FOR INSERT
TO authenticated
WITH CHECK (
  profile_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = business_stories.business_id
      AND b.owner_profile_id = (SELECT auth.uid())
      AND b.is_active = true
      AND b.deleted_at IS NULL
  )
);
