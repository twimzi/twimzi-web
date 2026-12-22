-- Send a dedicated transactional email whenever a business is first quarantined as spam.
-- The existing status-change trigger remains the single event source; this specializes
-- the queued template and includes the actual spam reason (not the review reason).

CREATE OR REPLACE FUNCTION public.queue_business_status_change_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_email text;
  v_name text;
  v_is_spam boolean := COALESCE(NEW.is_spam, false);
  v_reason text;
  v_template text;
BEGIN
  IF OLD.business_status IS NOT DISTINCT FROM NEW.business_status
     AND COALESCE(OLD.is_spam, false) IS NOT DISTINCT FROM COALESCE(NEW.is_spam, false) THEN
    RETURN NEW;
  END IF;

  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Only notify on the transition into spam quarantine, not on restoration.
  IF v_is_spam AND NOT COALESCE(OLD.is_spam, false) THEN
    v_template := 'business_marked_spam';
    v_reason := NEW.spam_reason;
  ELSE
    v_template := 'business_status_changed';
    v_reason := NEW.review_reason;
  END IF;

  SELECT u.email, COALESCE(NULLIF(p.full_name, ''), NEW.business_name)
    INTO v_email, v_name
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = NEW.owner_profile_id
  WHERE u.id = NEW.owner_profile_id;

  IF NULLIF(v_email, '') IS NOT NULL THEN
    INSERT INTO public.email_automation_queue
      (event_key, email, display_name, template_key, payload, scheduled_at)
    VALUES (
      'business-status-change:' || NEW.id::text || ':' || gen_random_uuid()::text,
      v_email,
      v_name,
      v_template,
      jsonb_build_object(
        'business_name', NEW.business_name,
        'business_id', NEW.id,
        'old_status', OLD.business_status::text,
        'new_status', CASE WHEN v_is_spam THEN 'spam' ELSE NEW.business_status::text END,
        'is_spam', v_is_spam,
        'reason', v_reason
      ),
      pg_catalog.now()
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- Allow the email worker to claim the new dedicated template.
CREATE OR REPLACE FUNCTION public.claim_email_automation_batch(p_limit integer DEFAULT 20)
RETURNS SETOF public.email_automation_queue
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF p_limit < 1 OR p_limit > 50 THEN
    RAISE EXCEPTION 'Batch size must be between 1 and 50';
  END IF;
  RETURN QUERY
  WITH due AS (
    SELECT q.id
    FROM public.email_automation_queue q
    WHERE (
      (q.status = 'queued' AND q.scheduled_at <= pg_catalog.now())
      OR (q.status = 'sending' AND q.locked_at < pg_catalog.now() - interval '10 minutes')
    )
    AND q.template_key IN (
      'business_review_approved',
      'business_review_rejected',
      'business_registration_received',
      'business_welcome',
      'business_profile_updated',
      'business_status_changed',
      'business_marked_spam'
    )
    AND q.created_at > timestamptz '2026-12-21 16:12:18.545461+00'
    ORDER BY q.scheduled_at, q.created_at
    FOR UPDATE SKIP LOCKED
    LIMIT p_limit
  )
  UPDATE public.email_automation_queue q
  SET status = 'sending',
      locked_at = pg_catalog.now(),
      attempts = q.attempts + 1,
      last_error = NULL
  FROM due
  WHERE q.id = due.id
  RETURNING q.*;
END;
$function$;

REVOKE ALL ON FUNCTION public.queue_business_status_change_email() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_business_status_change_email() TO service_role;
