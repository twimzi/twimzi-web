-- Return only explicitly published contact fields for approved public business profiles.
-- The UI links phone/WhatsApp only when the value passes strict E.164 validation.

CREATE OR REPLACE FUNCTION public.get_public_business_contact(p_business_id uuid)
RETURNS TABLE(phone text, whatsapp_number text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    NULLIF(trim(b.phone), ''),
    NULLIF(trim(b.whatsapp_number), '')
  FROM public.businesses b
  WHERE b.id = p_business_id
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_public_business_contact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_business_contact(uuid) TO anon, authenticated, service_role;
