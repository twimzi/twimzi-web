-- Attach verified business branch geography to community posts and stories.
-- Content inherits a location only from the business's active head-office branch;
-- no location is fabricated when the business has no verified branch.

CREATE OR REPLACE FUNCTION public.get_public_community_posts_with_location(
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 48,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  business_id uuid,
  category_id uuid,
  post_type character varying,
  title text,
  slug text,
  short_description text,
  description text,
  start_date timestamptz,
  end_date timestamptz,
  is_featured boolean,
  is_pinned boolean,
  published_at timestamptz,
  created_at timestamptz,
  like_count integer,
  comment_count integer,
  share_count integer,
  save_count integer,
  business_name text,
  business_slug text,
  business_public_handle text,
  business_type text,
  location_city text,
  location_state text,
  location_country text,
  location_country_code character(2)
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    bp.id,
    bp.business_id,
    bp.category_id,
    bp.post_type,
    bp.title,
    bp.slug,
    bp.short_description,
    bp.description,
    bp.start_date,
    bp.end_date,
    bp.is_featured,
    bp.is_pinned,
    bp.published_at,
    bp.created_at,
    bp.like_count,
    bp.comment_count,
    bp.share_count,
    bp.save_count,
    b.business_name,
    b.slug AS business_slug,
    b.public_handle AS business_public_handle,
    b.business_type,
    branch.city,
    branch.state,
    branch.country,
    branch.location_country_code
  FROM public.business_posts AS bp
  INNER JOIN public.businesses AS b ON b.id = bp.business_id
  LEFT JOIN LATERAL (
    SELECT bb.city, bb.state, bb.country, bb.location_country_code
    FROM public.business_branches AS bb
    WHERE bb.business_id = b.id
      AND bb.is_active = true
      AND bb.deleted_at IS NULL
    ORDER BY bb.is_head_office DESC, bb.created_at ASC, bb.id ASC
    LIMIT 1
  ) AS branch ON true
  WHERE bp.is_active = true
    AND bp.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND (
      NULLIF(trim(p_search), '') IS NULL
      OR b.business_name ILIKE '%' || trim(p_search) || '%'
      OR b.business_type ILIKE '%' || trim(p_search) || '%'
      OR COALESCE(b.description, '') ILIKE '%' || trim(p_search) || '%'
    )
  ORDER BY
    bp.is_pinned DESC,
    bp.is_featured DESC,
    COALESCE(bp.published_at, bp.created_at) DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 48), 1), 100)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$function$;

REVOKE ALL ON FUNCTION public.get_public_community_posts_with_location(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_community_posts_with_location(text, integer, integer) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_business_stories_with_location(p_limit integer DEFAULT 24)
RETURNS TABLE (
  id uuid,
  business_id uuid,
  caption text,
  created_at timestamptz,
  expires_at timestamptz,
  business_name text,
  business_slug text,
  media_object_path text,
  media_mime_type text,
  location_city text,
  location_state text,
  location_country text,
  location_country_code character(2)
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    s.id,
    s.business_id,
    s.caption,
    s.created_at,
    s.expires_at,
    b.business_name,
    b.slug AS business_slug,
    m.object_path AS media_object_path,
    m.mime_type AS media_mime_type,
    branch.city,
    branch.state,
    branch.country,
    branch.location_country_code
  FROM public.business_stories AS s
  JOIN public.businesses AS b ON b.id = s.business_id
  JOIN public.media AS m ON m.id = s.media_id
  LEFT JOIN LATERAL (
    SELECT bb.city, bb.state, bb.country, bb.location_country_code
    FROM public.business_branches AS bb
    WHERE bb.business_id = b.id
      AND bb.is_active = true
      AND bb.deleted_at IS NULL
    ORDER BY bb.is_head_office DESC, bb.created_at ASC, bb.id ASC
    LIMIT 1
  ) AS branch ON true
  WHERE s.is_active = true
    AND s.deleted_at IS NULL
    AND s.expires_at > now()
    AND b.business_status = 'approved'::public.business_status
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND m.is_public = true
    AND m.mime_type LIKE 'image/%'
  ORDER BY s.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 24), 1), 50);
$function$;

REVOKE ALL ON FUNCTION public.get_public_business_stories_with_location(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_business_stories_with_location(integer) TO anon, authenticated;
