
-- Notify business owners on every actual business_status transition.
-- The production trigger and processor were applied before this migration was committed.
drop trigger if exists trg_queue_business_approval_email on public.businesses;

create or replace function public.queue_business_status_change_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_email text;
  v_name text;
begin
  if old.business_status is not distinct from new.business_status
     or new.deleted_at is not null then
    return new;
  end if;

  select u.email, coalesce(nullif(p.full_name, ''), new.business_name)
    into v_email, v_name
  from auth.users u
  left join public.profiles p on p.id = new.owner_profile_id
  where u.id = new.owner_profile_id;

  if nullif(v_email, '') is not null then
    insert into public.email_automation_queue
      (event_key, email, display_name, template_key, payload, scheduled_at)
    values (
      'business-status-change:' || new.id::text || ':' || gen_random_uuid()::text,
      v_email,
      v_name,
      'business_status_changed',
      jsonb_build_object(
        'business_name', new.business_name,
        'business_id', new.id,
        'business_slug', new.slug,
        'old_status', old.business_status::text,
        'new_status', new.business_status::text,
        'reason', new.review_reason
      ),
      pg_catalog.now()
    );
  end if;

  return new;
end;
$function$;

drop trigger if exists trg_queue_business_status_change_email on public.businesses;
create trigger trg_queue_business_status_change_email
after update of business_status on public.businesses
for each row
execute function public.queue_business_status_change_email();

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
      'business_review_approved',
      'business_review_rejected',
      'business_registration_received',
      'business_welcome',
      'business_profile_updated',
      'business_status_changed'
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

revoke all on function public.queue_business_status_change_email() from public, anon, authenticated;
grant execute on function public.queue_business_status_change_email() to service_role;
