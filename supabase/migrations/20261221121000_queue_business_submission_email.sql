create or replace function public.queue_business_submission_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_email text; v_name text;
begin
 if new.business_status='pending' and old.business_status is distinct from 'pending' and new.deleted_at is null then
  select u.email,coalesce(nullif(pr.full_name,''),new.business_name) into v_email,v_name
  from auth.users u left join public.profiles pr on pr.id=u.id where u.id=new.owner_profile_id;
  if nullif(v_email,'') is not null then
   insert into public.email_automation_queue(event_key,email,display_name,template_key,payload,scheduled_at)
   values('business-submitted:'||new.id::text||':'||coalesce(new.review_submitted_at::text,new.updated_at::text),
    v_email,v_name,'business_registration_received',
    jsonb_build_object('business_name',new.business_name,'business_id',new.id),pg_catalog.now())
   on conflict(event_key) do nothing;
  end if;
 end if;
 return new;
end; $$;
drop trigger if exists trg_queue_business_submission_email on public.businesses;
create trigger trg_queue_business_submission_email after update of business_status on public.businesses
for each row execute function public.queue_business_submission_email();
revoke all on function public.queue_business_submission_email() from public,anon,authenticated;