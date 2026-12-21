alter table public.email_automation_queue
  add column if not exists sent_at timestamptz,
  add column if not exists provider_message_id text,
  add column if not exists locked_at timestamptz;

create index if not exists email_automation_processing_idx
  on public.email_automation_queue(status, locked_at);

create or replace function public.claim_email_automation_batch(p_limit integer default 20)
returns setof public.email_automation_queue
language plpgsql
security definer
set search_path = ''
as $$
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
        'business_welcome'
      )
      -- Protect the legacy backlog; only events created after activation are deliverable.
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
$$;

revoke all on function public.claim_email_automation_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_email_automation_batch(integer) to service_role;