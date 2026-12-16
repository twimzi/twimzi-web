-- Use a tightly scoped SECURITY DEFINER predicate so anon can check public
-- post media without receiving SELECT access to the private business_posts table.
CREATE OR REPLACE FUNCTION public.is_public_business_post_media(p_post_id uuid, p_media_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_posts bp
    JOIN public.businesses b ON b.id = bp.business_id
    JOIN public.media m ON m.id = p_media_id
    WHERE bp.id = p_post_id
      AND bp.is_active = true
      AND bp.deleted_at IS NULL
      AND b.business_status = 'approved'::public.business_status
      AND b.is_active = true
      AND b.deleted_at IS NULL
      AND m.is_public = true
  );
$function$;

REVOKE ALL ON FUNCTION public.is_public_business_post_media(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_business_post_media(uuid, uuid) TO anon;

DROP POLICY IF EXISTS business_post_media_public_read ON public.business_post_media;
CREATE POLICY business_post_media_public_read
ON public.business_post_media
FOR SELECT
TO anon
USING (
  is_active = true
  AND public.is_public_business_post_media(post_id, media_id)
);
