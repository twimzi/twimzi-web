-- Enforce E.164 for every new or changed phone value without rewriting
-- legacy national-format values that have not been explicitly corrected.
CREATE OR REPLACE FUNCTION public.enforce_e164_phone_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  new_row jsonb := to_jsonb(NEW);
  old_row jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
  new_phone text;
  old_phone text;
  new_whatsapp text;
  old_whatsapp text;
  new_contact_phone text;
  old_contact_phone text;
BEGIN
  new_phone := NULLIF(trim(new_row ->> 'phone'), '');
  old_phone := NULLIF(trim(old_row ->> 'phone'), '');
  new_whatsapp := NULLIF(trim(new_row ->> 'whatsapp_number'), '');
  old_whatsapp := NULLIF(trim(old_row ->> 'whatsapp_number'), '');
  new_contact_phone := NULLIF(trim(new_row ->> 'contact_person_phone'), '');
  old_contact_phone := NULLIF(trim(old_row ->> 'contact_person_phone'), '');

  IF new_phone IS NOT NULL
     AND (TG_OP = 'INSERT' OR new_phone IS DISTINCT FROM old_phone)
     AND new_phone !~ '^\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'Phone numbers must be valid E.164 values.'
      USING ERRCODE = '23514';
  END IF;

  IF new_whatsapp IS NOT NULL
     AND (TG_OP = 'INSERT' OR new_whatsapp IS DISTINCT FROM old_whatsapp)
     AND new_whatsapp !~ '^\+[1-9][0-9]{7,14}
END;
$function$;

REVOKE ALL ON FUNCTION public.enforce_e164_phone_write() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_e164_phone_write() TO anon, authenticated, service_role;

DROP TRIGGER IF EXISTS enforce_e164_phone_on_businesses ON public.businesses;
CREATE TRIGGER enforce_e164_phone_on_businesses
BEFORE INSERT OR UPDATE OF phone, whatsapp_number
ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_profiles ON public.profiles;
CREATE TRIGGER enforce_e164_phone_on_profiles
BEFORE INSERT OR UPDATE OF phone
ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_admin_contact_bank ON public.admin_contact_bank;
CREATE TRIGGER enforce_e164_phone_on_admin_contact_bank
BEFORE INSERT OR UPDATE OF phone
ON public.admin_contact_bank
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();
 THEN
    RAISE EXCEPTION 'WhatsApp numbers must be valid E.164 values.'
      USING ERRCODE = '23514';
  END IF;

  IF new_contact_phone IS NOT NULL
     AND (TG_OP = 'INSERT' OR new_contact_phone IS DISTINCT FROM old_contact_phone)
     AND new_contact_phone !~ '^\+[1-9][0-9]{7,14}
END;
$function$;

REVOKE ALL ON FUNCTION public.enforce_e164_phone_write() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_e164_phone_write() TO anon, authenticated, service_role;

DROP TRIGGER IF EXISTS enforce_e164_phone_on_businesses ON public.businesses;
CREATE TRIGGER enforce_e164_phone_on_businesses
BEFORE INSERT OR UPDATE OF phone, whatsapp_number
ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_profiles ON public.profiles;
CREATE TRIGGER enforce_e164_phone_on_profiles
BEFORE INSERT OR UPDATE OF phone
ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_admin_contact_bank ON public.admin_contact_bank;
CREATE TRIGGER enforce_e164_phone_on_admin_contact_bank
BEFORE INSERT OR UPDATE OF phone
ON public.admin_contact_bank
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();
 THEN
    RAISE EXCEPTION 'Contact phone numbers must be valid E.164 values.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.enforce_e164_phone_write() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_e164_phone_write() TO anon, authenticated, service_role;

DROP TRIGGER IF EXISTS enforce_e164_phone_on_businesses ON public.businesses;
CREATE TRIGGER enforce_e164_phone_on_businesses
BEFORE INSERT OR UPDATE OF phone, whatsapp_number
ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_profiles ON public.profiles;
CREATE TRIGGER enforce_e164_phone_on_profiles
BEFORE INSERT OR UPDATE OF phone
ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_admin_contact_bank ON public.admin_contact_bank;
CREATE TRIGGER enforce_e164_phone_on_admin_contact_bank
BEFORE INSERT OR UPDATE OF phone
ON public.admin_contact_bank
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_business_branches ON public.business_branches;
CREATE TRIGGER enforce_e164_phone_on_business_branches
BEFORE INSERT OR UPDATE OF phone, whatsapp_number
ON public.business_branches
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();

DROP TRIGGER IF EXISTS enforce_e164_phone_on_user_addresses ON public.user_addresses;
CREATE TRIGGER enforce_e164_phone_on_user_addresses
BEFORE INSERT OR UPDATE OF contact_person_phone
ON public.user_addresses
FOR EACH ROW
EXECUTE FUNCTION public.enforce_e164_phone_write();
