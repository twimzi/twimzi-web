DROP FUNCTION public.admin_get_users(text, integer, integer);
CREATE FUNCTION public.admin_get_users(
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  full_name text,
  username text,
  email text,
  phone text,
  city text,
  state text,
  country text,
  is_business boolean,
  is_verified boolean,
  account_status text,
  is_active boolean,
  created_at timestamptz,
  business_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT
    p.id,
    p.full_name::text,
    p.username::text,
    p.email::text,
    p.phone::text,
    p.city::text,
    p.state::text,
    p.country::text,
    p.is_business,
    p.is_verified,
    p.account_status::text,
    p.is_active,
    p.created_at,
    (
      SELECT string_agg(DISTINCT b.business_name, ', ' ORDER BY b.business_name)
      FROM public.businesses b
      WHERE b.owner_profile_id = p.id
        AND b.deleted_at IS NULL
    ) AS business_name
  FROM public.profiles p
  WHERE public.is_super_admin()
    AND p.deleted_at IS NULL
    AND (
      p_search IS NULL
      OR btrim(p_search) = ''
      OR p.full_name ILIKE '%' || btrim(p_search) || '%'
      OR p.username ILIKE '%' || btrim(p_search) || '%'
      OR p.email ILIKE '%' || btrim(p_search) || '%'
      OR p.phone ILIKE '%' || btrim(p_search) || '%'
      OR EXISTS (
        SELECT 1 FROM public.businesses sb
        WHERE sb.owner_profile_id = p.id
          AND sb.deleted_at IS NULL
          AND sb.business_name ILIKE '%' || btrim(p_search) || '%'
      )
    )
  ORDER BY p.created_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 100))
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$function$;
GRANT EXECUTE ON FUNCTION public.admin_get_users(text, integer, integer) TO authenticated, service_role;
