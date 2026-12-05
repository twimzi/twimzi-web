CREATE OR REPLACE FUNCTION public.calculate_business_profile_completion(business_uuid uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT COALESCE(
    CASE WHEN NULLIF(BTRIM(b.business_name), '') IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN NULLIF(BTRIM(b.description), '') IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN NULLIF(BTRIM(b.phone), '') IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN NULLIF(BTRIM(b.email::text), '') IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN NULLIF(BTRIM(b.website), '') IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN b.logo_media_id IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN b.cover_media_id IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN NULLIF(BTRIM(b.public_handle), '') IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN NULLIF(BTRIM(b.business_type), '') IS NOT NULL THEN 10 ELSE 0 END +
    CASE WHEN b.verification_status IS NOT NULL THEN 10 ELSE 0 END,
    0
  )::integer
  FROM public.businesses b
  WHERE b.id = business_uuid;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_business_profile_completion()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  NEW.profile_completion :=
    (CASE WHEN NULLIF(BTRIM(NEW.business_name), '') IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NULLIF(BTRIM(NEW.description), '') IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NULLIF(BTRIM(NEW.phone), '') IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NULLIF(BTRIM(NEW.email::text), '') IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NULLIF(BTRIM(NEW.website), '') IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NEW.logo_media_id IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NEW.cover_media_id IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NULLIF(BTRIM(NEW.public_handle), '') IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NULLIF(BTRIM(NEW.business_type), '') IS NOT NULL THEN 10 ELSE 0 END +
     CASE WHEN NEW.verification_status IS NOT NULL THEN 10 ELSE 0 END)::smallint;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_business_profile_completion ON public.businesses;
CREATE TRIGGER trg_business_profile_completion
BEFORE INSERT OR UPDATE ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.refresh_business_profile_completion();

UPDATE public.businesses
SET profile_completion = profile_completion
WHERE profile_completion IS DISTINCT FROM public.calculate_business_profile_completion(id);
