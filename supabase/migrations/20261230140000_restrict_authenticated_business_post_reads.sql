-- Keep authenticated public reads aligned with anonymous approved-business visibility.
-- Business owners retain access to their own posts through business_posts_select_owner.
DROP POLICY IF EXISTS business_posts_select ON public.business_posts;

CREATE POLICY business_posts_select
ON public.business_posts
FOR SELECT
TO authenticated
USING (
  is_active = true
  AND deleted_at IS NULL
  AND public.is_public_approved_business(business_id)
);
