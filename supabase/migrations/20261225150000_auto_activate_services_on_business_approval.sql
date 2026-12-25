-- Automatically publish a business's existing services when the business is approved.
-- Public service visibility is already gated by the parent business being approved
-- and active in get_public_services; this synchronizes each non-deleted service's
-- is_active flag at the moment the business becomes publicly eligible.

CREATE OR REPLACE FUNCTION public.activate_services_after_business_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.business_status = 'approved'::public.business_status
     AND NEW.is_active = true
     AND (
       OLD.business_status IS DISTINCT FROM NEW.business_status
       OR OLD.is_active IS DISTINCT FROM NEW.is_active
     ) THEN
    UPDATE public.services
    SET is_active = true,
        updated_at = pg_catalog.now()
    WHERE business_id = NEW.id
      AND deleted_at IS NULL
      AND is_active IS DISTINCT FROM true;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_activate_services_after_business_approval
  ON public.businesses;

CREATE TRIGGER trg_activate_services_after_business_approval
AFTER UPDATE OF business_status, is_active
ON public.businesses
FOR EACH ROW
WHEN (
  NEW.business_status = 'approved'::public.business_status
  AND NEW.is_active = true
  AND (
    OLD.business_status IS DISTINCT FROM NEW.business_status
    OR OLD.is_active IS DISTINCT FROM NEW.is_active
  )
)
EXECUTE FUNCTION public.activate_services_after_business_approval();

REVOKE ALL ON FUNCTION public.activate_services_after_business_approval() FROM PUBLIC, anon, authenticated;
