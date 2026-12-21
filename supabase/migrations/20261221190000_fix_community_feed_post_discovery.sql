-- Fetch community posts directly instead of selecting posts from only the first
-- 24 alphabetically/ranked businesses. This ensures posts from newer businesses
-- outside that directory page are discoverable in the public feed.
CREATE OR REPLACE FUNCTION public.get_public_community_posts(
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
  business_type text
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
    b.business_type
  FROM public.business_posts AS bp
  INNER JOIN public.businesses AS b ON b.id = bp.business_id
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

REVOKE ALL ON FUNCTION public.get_public_community_posts(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_community_posts(text, integer, integer) TO anon, authenticated;