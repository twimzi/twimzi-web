-- Expose only the public logo object paths for approved, active businesses.
-- The businesses table intentionally has owner-only SELECT RLS, so the
-- Community server query must not read it directly for anonymous visitors.
CREATE OR REPLACE FUNCTION public.get_public_business_logo_media(
  p_business_ids uuid[]
)
RETURNS TABLE (
  business_id uuid,
  object_path text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
  SELECT b.id, m.object_path
  FROM public.businesses AS b
  INNER JOIN public.media AS m
    ON m.id = b.logo_media_id
  WHERE b.id = ANY(COALESCE(p_business_ids, ARRAY[]::uuid[]))
    AND cardinality(COALESCE(p_business_ids, ARRAY[]::uuid[])) <= 300
    AND b.business_status = 'approved'::public.business_status
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND m.is_public = true
    AND m.object_path IS NOT NULL;
$function$;

REVOKE ALL ON FUNCTION public.get_public_business_logo_media(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_business_logo_media(uuid[]) TO anon, authenticated;
