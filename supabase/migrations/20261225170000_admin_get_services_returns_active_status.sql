-- Return the service active flag to the Super Admin Services catalogue.
-- The admin page already renders Service.is_active, but the previous RPC
-- omitted that field, causing every service to appear as Inactive.

DROP FUNCTION public.admin_get_services(text, uuid, integer, integer);

CREATE FUNCTION public.admin_get_services(
    p_search text DEFAULT NULL::text,
    p_business_id uuid DEFAULT NULL::uuid,
    p_limit integer DEFAULT 100,
    p_offset integer DEFAULT 0
)
RETURNS TABLE(
    id uuid,
    business_id uuid,
    business_name text,
    service_code text,
    service_name text,
    slug text,
    short_description text,
    duration_minutes integer,
    price numeric,
    booking_required boolean,
    home_service_available boolean,
    service_radius_km numeric,
    is_featured boolean,
    is_active boolean,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
    SELECT
        s.id,
        s.business_id,
        b.business_name::text,
        s.service_code::text,
        s.service_name::text,
        s.slug::text,
        s.short_description::text,
        s.duration_minutes,
        s.price,
        s.booking_required,
        s.home_service_available,
        s.service_radius_km,
        s.is_featured,
        s.is_active,
        s.created_at,
        s.updated_at
    FROM public.services s
    INNER JOIN public.businesses b
        ON b.id = s.business_id
    WHERE public.is_super_admin()
      AND s.deleted_at IS NULL
      AND b.deleted_at IS NULL
      AND (
          p_business_id IS NULL
          OR s.business_id = p_business_id
      )
      AND (
          p_search IS NULL
          OR btrim(p_search) = ''
          OR s.service_name ILIKE '%' || btrim(p_search) || '%'
          OR s.service_code ILIKE '%' || btrim(p_search) || '%'
          OR s.slug ILIKE '%' || btrim(p_search) || '%'
          OR s.short_description ILIKE '%' || btrim(p_search) || '%'
          OR b.business_name ILIKE '%' || btrim(p_search) || '%'
      )
    ORDER BY s.created_at DESC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 100))
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$function$;

ALTER FUNCTION public.admin_get_services(text, uuid, integer, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_get_services(text, uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_services(text, uuid, integer, integer) TO authenticated, service_role;
