-- Quarantine suspicious business listings without deleting their records or owner accounts.
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS is_spam boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS spam_reason text,
  ADD COLUMN IF NOT EXISTS spam_marked_at timestamptz,
  ADD COLUMN IF NOT EXISTS spam_marked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS spam_previous_status public.business_status,
  ADD COLUMN IF NOT EXISTS spam_previous_is_active boolean;

CREATE INDEX IF NOT EXISTS businesses_spam_created_at_idx
  ON public.businesses (created_at DESC)
  WHERE is_spam = true AND deleted_at IS NULL;

COMMENT ON COLUMN public.businesses.is_spam IS
  'Super Admin moderation quarantine flag. Spam records are retained but never publicly listed.';
COMMENT ON COLUMN public.businesses.spam_reason IS
  'Optional internal reason recorded when a business is quarantined as spam.';

CREATE OR REPLACE FUNCTION public.get_admin_businesses(
  p_search text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  business_name text,
  business_code character varying,
  legal_name text,
  slug text,
  public_handle text,
  description text,
  business_type text,
  email text,
  phone text,
  whatsapp_number text,
  website text,
  established_year integer,
  gst_number text,
  pan_number text,
  business_status text,
  verification_status text,
  is_active boolean,
  is_featured boolean,
  featured_until timestamptz,
  priority_score numeric,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'forbidden' USING errcode = '42501';
  END IF;

  RETURN QUERY
  SELECT
    b.id,
    b.business_name::text,
    b.business_code,
    b.legal_name,
    b.slug,
    b.public_handle,
    b.description,
    b.business_type::text,
    b.email::text,
    b.phone::text,
    b.whatsapp_number::text,
    b.website,
    b.established_year,
    b.gst_number::text,
    b.pan_number::text,
    CASE WHEN b.is_spam THEN 'spam' ELSE b.business_status::text END,
    b.verification_status::text,
    b.is_active,
    b.is_featured,
    b.featured_until,
    b.priority_score::numeric,
    b.created_at
  FROM public.businesses AS b
  WHERE b.deleted_at IS NULL
    AND (
      NULLIF(pg_catalog.btrim(p_search), '') IS NULL
      OR b.business_name ILIKE '%' || pg_catalog.btrim(p_search) || '%'
      OR COALESCE(b.business_code, '') ILIKE '%' || pg_catalog.btrim(p_search) || '%'
      OR COALESCE(b.slug, '') ILIKE '%' || pg_catalog.btrim(p_search) || '%'
      OR COALESCE(b.public_handle, '') ILIKE '%' || pg_catalog.btrim(p_search) || '%'
      OR COALESCE(b.email::text, '') ILIKE '%' || pg_catalog.btrim(p_search) || '%'
    )
    AND (
      NULLIF(pg_catalog.btrim(p_status), '') IS NULL
      OR (pg_catalog.btrim(p_status) = 'spam' AND b.is_spam = true)
      OR (pg_catalog.btrim(p_status) = 'pending' AND b.is_spam = false AND b.business_status::text IN ('draft', 'pending'))
      OR (pg_catalog.btrim(p_status) NOT IN ('pending', 'spam') AND b.is_spam = false AND b.business_status::text = pg_catalog.btrim(p_status))
    )
  ORDER BY b.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 100)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_business_spam(
  p_business_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_business public.businesses%ROWTYPE;
  v_reason text := NULLIF(pg_catalog.left(pg_catalog.btrim(p_reason), 500), '');
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden' USING errcode = '42501';
  END IF;

  IF p_action NOT IN ('mark_spam', 'restore', 'approve', 'reject') THEN
    RAISE EXCEPTION 'Unsupported spam moderation action';
  END IF;

  IF p_action = 'reject' AND v_reason IS NULL THEN
    RAISE EXCEPTION 'A rejection reason is required';
  END IF;

  SELECT * INTO v_business
  FROM public.businesses
  WHERE id = p_business_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business not found';
  END IF;

  IF p_action = 'mark_spam' THEN
    IF v_business.is_spam THEN
      RETURN true;
    END IF;

    UPDATE public.businesses
    SET is_spam = true,
        spam_reason = v_reason,
        spam_marked_at = pg_catalog.now(),
        spam_marked_by = auth.uid(),
        spam_previous_status = business_status,
        spam_previous_is_active = is_active,
        business_status = 'suspended'::public.business_status,
        is_active = false,
        updated_at = pg_catalog.now(),
        updated_by = auth.uid()
    WHERE id = p_business_id;

    PERFORM public.admin_write_audit_log(
      'BUSINESSES', 'MARKED_AS_SPAM', 'businesses', p_business_id,
      pg_catalog.jsonb_build_object('business_status', v_business.business_status, 'is_active', v_business.is_active),
      pg_catalog.jsonb_build_object('business_status', 'spam', 'spam_reason', v_reason)
    );
    RETURN true;
  END IF;

  IF NOT v_business.is_spam THEN
    RAISE EXCEPTION 'This business is not in the spam folder';
  END IF;

  IF p_action = 'restore' THEN
    UPDATE public.businesses
    SET is_spam = false,
        spam_reason = NULL,
        spam_marked_at = NULL,
        spam_marked_by = NULL,
        spam_previous_status = NULL,
        spam_previous_is_active = NULL,
        business_status = 'pending'::public.business_status,
        is_active = true,
        review_reason = NULL,
        updated_at = pg_catalog.now(),
        updated_by = auth.uid()
    WHERE id = p_business_id;

    PERFORM public.admin_write_audit_log(
      'BUSINESSES', 'RESTORED_FROM_SPAM_TO_PENDING', 'businesses', p_business_id,
      pg_catalog.jsonb_build_object('business_status', 'spam', 'spam_reason', v_business.spam_reason),
      pg_catalog.jsonb_build_object('business_status', 'pending', 'is_spam', false)
    );
    RETURN true;
  END IF;

  -- Route approval/rejection through the existing review workflow so owner
  -- notifications and email automation remain consistent with normal reviews.
  UPDATE public.businesses
  SET is_spam = false,
      spam_reason = NULL,
      spam_marked_at = NULL,
      spam_marked_by = NULL,
      spam_previous_status = NULL,
      spam_previous_is_active = NULL,
      business_status = 'pending'::public.business_status,
      is_active = true,
      review_reason = NULL,
      updated_at = pg_catalog.now(),
      updated_by = auth.uid()
  WHERE id = p_business_id;

  PERFORM public.admin_review_business(
    p_business_id,
    CASE WHEN p_action = 'approve' THEN 'approved' ELSE 'rejected' END,
    CASE WHEN p_action = 'reject' THEN v_reason ELSE NULL END
  );

  PERFORM public.admin_write_audit_log(
    'BUSINESSES',
    CASE WHEN p_action = 'approve' THEN 'APPROVED_FROM_SPAM' ELSE 'REJECTED_FROM_SPAM' END,
    'businesses',
    p_business_id,
    pg_catalog.jsonb_build_object('business_status', 'spam', 'spam_reason', v_business.spam_reason),
    pg_catalog.jsonb_build_object('business_status', CASE WHEN p_action = 'approve' THEN 'approved' ELSE 'rejected' END, 'is_spam', false)
  );

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_set_business_spam(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_business_spam(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_set_business_spam(uuid, text, text) TO authenticated;


-- A quarantined business must never be republished through another admin RPC
-- or a future status-editing path. Only the spam moderation RPC may clear is_spam.
CREATE OR REPLACE FUNCTION public.prevent_spam_business_publication()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.is_spam IS TRUE
     AND (
       NEW.business_status = 'approved'::public.business_status
       OR NEW.is_active IS TRUE
     ) THEN
    RAISE EXCEPTION 'This business is quarantined as spam. Restore or approve it from the Spam folder.';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS businesses_prevent_spam_publication ON public.businesses;
CREATE TRIGGER businesses_prevent_spam_publication
  BEFORE INSERT OR UPDATE OF is_spam, business_status, is_active
  ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_spam_business_publication();

REVOKE ALL ON FUNCTION public.prevent_spam_business_publication() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prevent_spam_business_publication() FROM anon;
REVOKE ALL ON FUNCTION public.prevent_spam_business_publication() FROM authenticated;
