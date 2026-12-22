-- Return login emails for businesses to verified Super Admins only.
-- This avoids relying on direct table reads that are restricted by owner RLS.
CREATE OR REPLACE FUNCTION public.admin_get_business_owner_emails(
  p_business_ids uuid[]
)
RETURNS TABLE (
  business_id uuid,
  owner_email text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'forbidden' USING errcode = '42501';
  END IF;

  RETURN QUERY
  SELECT
    b.id,
    NULLIF(pg_catalog.btrim(p.email::text), '')
  FROM public.businesses AS b
  LEFT JOIN public.profiles AS p
    ON p.id = b.owner_profile_id
  WHERE b.id = ANY(COALESCE(p_business_ids, ARRAY[]::uuid[]))
    AND b.deleted_at IS NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_business_owner_emails(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_business_owner_emails(uuid[]) TO authenticated;
