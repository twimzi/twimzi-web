-- Correct the Super Admin pending-approval count.
-- The previous implementation counted draft records instead of pending records.
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats()
RETURNS TABLE(
  total_users bigint,
  total_businesses bigint,
  pending_businesses bigint,
  approved_businesses bigint,
  total_products bigint,
  total_services bigint,
  total_offers bigint,
  total_posts bigint,
  total_reports bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT count(*) FROM public.profiles WHERE deleted_at IS NULL),
    (SELECT count(*) FROM public.businesses WHERE deleted_at IS NULL),
    (SELECT count(*) FROM public.businesses WHERE deleted_at IS NULL AND business_status::text = 'pending'),
    (SELECT count(*) FROM public.businesses WHERE deleted_at IS NULL AND business_status::text = 'approved'),
    (SELECT count(*) FROM public.products WHERE deleted_at IS NULL),
    (SELECT count(*) FROM public.services WHERE deleted_at IS NULL),
    (SELECT count(*) FROM public.offers WHERE deleted_at IS NULL),
    (SELECT count(*) FROM public.business_posts WHERE deleted_at IS NULL),
    (SELECT count(*) FROM public.entity_reports);
END;
$function$;
