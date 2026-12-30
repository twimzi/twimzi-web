-- Keep only the three essential registration-journey emails.
-- OTP is delivered by Supabase Auth and is intentionally outside this Resend queue.

drop trigger if exists trg_queue_twimzi_business_emails on public.businesses;
drop trigger if exists trg_queue_business_profile_updated_email on public.businesses;
drop trigger if exists trg_queue_business_status_change_email on public.businesses;

-- Remove already queued non-essential automation so the worker cannot spend quota on it.
update public.email_automation_queue
set status = 'cancelled',
    locked_at = null,
    last_error = 'Cancelled by the transactional email quota policy.'
where status in ('queued', 'sending')
  and template_key in (
    'business_welcome',
    'profile_reminder',
    'business_profile_updated',
    'business_status_changed'
  );

create or replace function public.claim_email_automation_batch(p_limit integer default 20)
returns setof public.email_automation_queue
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if p_limit < 1 or p_limit > 50 then
    raise exception 'Batch size must be between 1 and 50';
  end if;

  return query
  with due as (
    select q.id
    from public.email_automation_queue q
    where (
      (q.status = 'queued' and q.scheduled_at <= pg_catalog.now())
      or (q.status = 'sending' and q.locked_at < pg_catalog.now() - interval '10 minutes')
    )
      and q.template_key in (
        'business_registration_received',
        'business_review_approved',
        'business_review_rejected'
      )
      and q.created_at > timestamptz '2026-12-21 16:12:18.545461+00'
    order by q.scheduled_at, q.created_at
    for update skip locked
    limit p_limit
  )
  update public.email_automation_queue q
  set status = 'sending',
      locked_at = pg_catalog.now(),
      attempts = q.attempts + 1,
      last_error = null
  from due
  where q.id = due.id
  returning q.*;
end;
$function$;

revoke all on function public.claim_email_automation_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_email_automation_batch(integer) to service_role;
