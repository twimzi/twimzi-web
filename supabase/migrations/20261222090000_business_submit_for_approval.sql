alter table public.businesses
  add column if not exists review_submitted_at timestamptz,
  add column if not exists review_decided_at timestamptz,
  add column if not exists review_decided_by uuid references auth.users(id),
  add column if not exists review_reason text;

create or replace function public.submit_business_for_review(p_business_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := auth.uid(); v_business public.businesses%rowtype; v_admin record;
begin
  if v_owner is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into v_business from public.businesses
  where id=p_business_id and owner_profile_id=v_owner and deleted_at is null and is_active=true for update;
  if not found then raise exception 'Business not found or access denied' using errcode = '42501'; end if;
  if v_business.business_status='approved' then raise exception 'This business is already approved'; end if;
  if v_business.business_status='pending' then raise exception 'This business is already under review'; end if;
  if nullif(trim(v_business.business_name),'') is null or nullif(trim(v_business.business_type),'') is null then
    raise exception 'Complete the business name and business type before submitting';
  end if;
  update public.businesses set business_status='pending'::public.business_status,
    review_submitted_at=pg_catalog.now(), review_decided_at=null, review_decided_by=null,
    review_reason=null, updated_at=pg_catalog.now(), updated_by=v_owner where id=p_business_id;
  for v_admin in
    select ur.profile_id from public.user_roles ur join public.roles r on r.id=ur.role_id
    where r.role_code='SUPER_ADMIN' and r.is_active=true and r.deleted_at is null
      and ur.is_active=true and ur.deleted_at is null
      and (ur.expires_at is null or ur.expires_at>pg_catalog.now())
  loop
    insert into public.notifications(recipient_profile_id,notification_type,title,message,reference_type,reference_id,entity_type,entity_id,action_type,action_value,priority,metadata)
    values(v_admin.profile_id,'business_review','Business listing awaiting review',
      v_business.business_name || ' has been submitted for approval.','business',p_business_id,'business',p_business_id,
      'open_url','/admin/businesses/'||p_business_id::text,1,
      jsonb_build_object('business_name',v_business.business_name,'business_code',v_business.business_code));
  end loop;
  return true;
end; $$;
revoke all on function public.submit_business_for_review(uuid) from public,anon;
grant execute on function public.submit_business_for_review(uuid) to authenticated;

create or replace function public.admin_review_business(p_business_id uuid,p_decision text,p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_business public.businesses%rowtype; v_email text; v_name text;
begin
  if not public.is_super_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected'; end if;
  if p_decision='rejected' and nullif(trim(p_reason),'') is null then raise exception 'A rejection reason is required'; end if;
  select * into v_business from public.businesses where id=p_business_id and deleted_at is null for update;
  if not found then raise exception 'Business not found'; end if;
  if v_business.business_status<>'pending' then raise exception 'Only pending businesses can be reviewed'; end if;
  update public.businesses set business_status=p_decision::public.business_status,
    is_active=(p_decision='approved'), review_decided_at=pg_catalog.now(), review_decided_by=auth.uid(),
    review_reason=case when p_decision='rejected' then trim(p_reason) else null end,
    updated_at=pg_catalog.now(), updated_by=auth.uid() where id=p_business_id;
  insert into public.notifications(recipient_profile_id,sender_profile_id,notification_type,title,message,reference_type,reference_id,entity_type,entity_id,action_type,action_value,priority,metadata)
  values(v_business.owner_profile_id,auth.uid(),'business_review',
    case when p_decision='approved' then 'Business listing approved' else 'Business listing needs changes' end,
    case when p_decision='approved' then v_business.business_name||' is approved and is now public on Twimzi.'
      else v_business.business_name||' was not approved. Reason: '||trim(p_reason) end,
    'business',p_business_id,'business',p_business_id,'open_url','/businesses/dashboard',1,
    jsonb_build_object('decision',p_decision,'reason',case when p_decision='rejected' then trim(p_reason) else null end));
  select u.email,coalesce(pr.full_name,v_business.business_name) into v_email,v_name
  from auth.users u left join public.profiles pr on pr.id=u.id where u.id=v_business.owner_profile_id;
  if v_email is not null and v_email<>'' then
    insert into public.email_automation_queue(event_key,email,display_name,template_key,payload,scheduled_at)
    values('business-review-'||p_decision||':'||p_business_id::text,v_email,v_name,
      case when p_decision='approved' then 'business_review_approved' else 'business_review_rejected' end,
      jsonb_build_object('business_name',v_business.business_name,'business_id',p_business_id,'decision',p_decision,
        'reason',case when p_decision='rejected' then trim(p_reason) else null end),pg_catalog.now())
    on conflict(event_key) do nothing;
  end if;
  perform public.admin_write_audit_log('BUSINESSES','REVIEW_'||upper(p_decision),'businesses',p_business_id,
    jsonb_build_object('business_status',v_business.business_status),
    jsonb_build_object('business_status',p_decision,'review_reason',case when p_decision='rejected' then trim(p_reason) else null end));
  return true;
end; $$;
revoke all on function public.admin_review_business(uuid,text,text) from public,anon;
grant execute on function public.admin_review_business(uuid,text,text) to authenticated;
