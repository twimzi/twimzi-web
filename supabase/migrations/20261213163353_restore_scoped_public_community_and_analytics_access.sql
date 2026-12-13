-- Restore narrowly scoped public access required by the live community and analytics flows.
-- The public analytics policy already validates event names, metadata shape, and payload size.
GRANT INSERT (event_name, platform, device_type, profile_id, metadata)
  ON TABLE public.analytics_events TO anon;

-- Public post media is readable only when its post and business are publicly active
-- and the linked media record is explicitly marked public.
GRANT SELECT ON TABLE public.business_post_media TO anon;
DROP POLICY IF EXISTS business_post_media_public_read ON public.business_post_media;
CREATE POLICY business_post_media_public_read
ON public.business_post_media
FOR SELECT
TO anon
USING (
  is_active = true
  AND EXISTS (
    SELECT 1
    FROM public.business_posts bp
    JOIN public.businesses b ON b.id = bp.business_id
    JOIN public.media m ON m.id = business_post_media.media_id
    WHERE bp.id = business_post_media.post_id
      AND bp.is_active = true
      AND bp.deleted_at IS NULL
      AND b.business_status = 'approved'::public.business_status
      AND b.is_active = true
      AND b.deleted_at IS NULL
      AND m.is_public = true
  )
);

GRANT SELECT ON TABLE public.media TO anon;
DROP POLICY IF EXISTS media_public_read ON public.media;
CREATE POLICY media_public_read
ON public.media
FOR SELECT
TO anon
USING (is_public = true);

-- Users can inspect only their own like rows; count and mutations remain behind RPCs.
GRANT SELECT ON TABLE public.business_post_likes TO authenticated;
DROP POLICY IF EXISTS business_post_likes_select_own ON public.business_post_likes;
CREATE POLICY business_post_likes_select_own
ON public.business_post_likes
FOR SELECT
TO authenticated
USING (profile_id = (SELECT auth.uid()));

-- The existing SELECT policy limits saved rows to the signed-in owner.
GRANT SELECT ON TABLE public.business_post_saves TO authenticated;

-- Anonymous callers can receive only rows matched by the function's public visibility
-- branch; follower-only and owner-only rows remain inaccessible when auth.uid() is null.
GRANT EXECUTE ON FUNCTION public.get_active_offers(uuid) TO anon;
