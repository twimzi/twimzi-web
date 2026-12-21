create or replace function public.queue_business_profile_updated_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_email text; v_name text; v_changed_fields text[];
begin
  v_changed_fields := array_remove(array[
    case when old.business_name is distinct from new.business_name then 'business name' end,
    case when old.description is distinct from new.description then 'description' end,
    case when old.business_type is distinct from new.business_type then 'business type' end,
    case when old.email is distinct from new.email then 'business email' end,
    case when old.phone is distinct from new.phone then 'phone number' end,
    case when old.whatsapp_number is distinct from new.whatsapp_number then 'WhatsApp number' end,
    case when old.website is distinct from new.website then 'website' end,
    case when old.established_year is distinct from new.established_year then 'established year' end,
    case when old.keywords is distinct from new.keywords then 'keywords' end,
    case when old.hashtags is distinct from new.hashtags then 'hashtags' end
  ], null);
  if cardinality(v_changed_fields) = 0 or new.deleted_at is not null then return new; end if;
  select u.email, coalesce(nullif(p.full_name, ''), new.business_name)
    into v_email, v_name
  from auth.users u left join public.profiles p on p.id = u.id
  where u.id = new.owner_profile_id;
  if nullif(v_email, '') is not null then
    insert into public.email_automation_queue(event_key,email,display_name,template_key,payload,scheduled_at)
    values (
      'business-profile-updated:' || new.id::text || ':' || txid_current()::text,
      v_email,v_name,'business_profile_updated',
      jsonb_build_object('business_name',new.business_name,'business_id',new.id,'changed_fields',to_jsonb(v_changed_fields)),
      pg_catalog.now()
    ) on conflict(event_key) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.queue_business_profile_updated_email() from public, anon, authenticated;
drop trigger if exists trg_queue_business_profile_updated_email on public.businesses;
create trigger trg_queue_business_profile_updated_email
after update of business_name, description, business_type, email, phone, whatsapp_number, website, established_year, keywords, hashtags
on public.businesses for each row execute function public.queue_business_profile_updated_email();

create or replace function public.claim_email_automation_batch(p_limit integer default 20)
returns setof public.email_automation_queue language plpgsql security definer set search_path = ''
as $$
begin
  if p_limit < 1 or p_limit > 50 then raise exception 'Batch size must be between 1 and 50'; end if;
  return query
  with due as (
    select q.id from public.email_automation_queue q
    where ((q.status='queued' and q.scheduled_at<=pg_catalog.now())
      or (q.status='sending' and q.locked_at<pg_catalog.now()-interval '10 minutes'))
      and q.template_key in ('business_review_approved','business_review_rejected','business_registration_received','business_welcome','business_profile_updated')
      and q.created_at > timestamptz '2026-12-21 16:12:18.545461+00'
    order by q.scheduled_at,q.created_at for update skip locked limit p_limit
  )
  update public.email_automation_queue q
  set status='sending',locked_at=pg_catalog.now(),attempts=q.attempts+1,last_error=null
  from due where q.id=due.id returning q.*;
end;
$$;
revoke all on function public.claim_email_automation_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_email_automation_batch(integer) to service_role;