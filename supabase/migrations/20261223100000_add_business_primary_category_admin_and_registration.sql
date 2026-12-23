create or replace function public.admin_get_business_primary_categories(p_business_ids uuid[])
returns table(business_id uuid, category_id uuid, category_name text)
language sql stable security definer set search_path=public as $$
 select bc.business_id,c.id,c.category_name from public.business_categories bc
 join public.categories c on c.id=bc.category_id
 where public.is_super_admin() and bc.business_id=any(coalesce(p_business_ids,'{}'::uuid[]))
 and bc.is_active and bc.deleted_at is null and bc.is_primary
 and c.is_active and c.deleted_at is null;
$$;

create or replace function public.admin_set_business_primary_category(p_business_id uuid,p_category_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare v_old jsonb; v_new jsonb; v_category_name text;
begin
 if auth.uid() is null or not public.is_super_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
 if not exists(select 1 from public.businesses where id=p_business_id and deleted_at is null) then raise exception 'Business not found'; end if;
 if p_category_id is not null then
  select category_name into v_category_name from public.categories where id=p_category_id and is_active and is_searchable and deleted_at is null;
  if not found then raise exception 'Choose an active, searchable category'; end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('category_id',bc.category_id,'is_primary',bc.is_primary)),'[]'::jsonb) into v_old
 from public.business_categories bc where bc.business_id=p_business_id and bc.is_active and bc.deleted_at is null;
 update public.business_categories set is_primary=false,updated_at=now(),updated_by=auth.uid()
 where business_id=p_business_id and is_active and deleted_at is null;
 if p_category_id is not null then
  update public.business_categories set is_primary=true,is_active=true,deleted_at=null,updated_at=now(),updated_by=auth.uid()
  where business_id=p_business_id and category_id=p_category_id;
  if not found then insert into public.business_categories(business_id,category_id,is_primary,is_active,created_by,updated_by)
   values(p_business_id,p_category_id,true,true,auth.uid(),auth.uid()); end if;
 end if;
 update public.businesses set business_type_id=p_category_id,business_type=coalesce(v_category_name,business_type),updated_at=now(),updated_by=auth.uid() where id=p_business_id;
 select coalesce(jsonb_agg(jsonb_build_object('category_id',bc.category_id,'is_primary',bc.is_primary)),'[]'::jsonb) into v_new
 from public.business_categories bc where bc.business_id=p_business_id and bc.is_active and bc.deleted_at is null;
 perform public.admin_write_audit_log('BUSINESSES','UPDATE_PRIMARY_CATEGORY','businesses',p_business_id,v_old,v_new);
 return true;
end; $$;

create or replace function public.set_my_business_primary_category(p_business_id uuid,p_category_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare v_category_name text;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not exists(select 1 from public.businesses where id=p_business_id and owner_profile_id=auth.uid() and deleted_at is null) then
  raise exception 'Business not found or access denied' using errcode='42501'; end if;
 if p_category_id is not null then
  select category_name into v_category_name from public.categories where id=p_category_id and is_active and is_searchable and deleted_at is null;
  if not found then raise exception 'Choose an active, searchable category'; end if;
 end if;
 update public.business_categories set is_primary=false,updated_at=now(),updated_by=auth.uid()
 where business_id=p_business_id and is_active and deleted_at is null;
 if p_category_id is not null then
  update public.business_categories set is_primary=true,is_active=true,deleted_at=null,updated_at=now(),updated_by=auth.uid()
  where business_id=p_business_id and category_id=p_category_id;
  if not found then insert into public.business_categories(business_id,category_id,is_primary,is_active,created_by,updated_by)
   values(p_business_id,p_category_id,true,true,auth.uid(),auth.uid()); end if;
 end if;
 update public.businesses set business_type_id=p_category_id,business_type=coalesce(v_category_name,business_type),updated_at=now(),updated_by=auth.uid() where id=p_business_id;
 return true;
end; $$;

revoke all on function public.admin_get_business_primary_categories(uuid[]) from public,anon;
grant execute on function public.admin_get_business_primary_categories(uuid[]) to authenticated;
revoke all on function public.admin_set_business_primary_category(uuid,uuid) from public,anon;
grant execute on function public.admin_set_business_primary_category(uuid,uuid) to authenticated;
revoke all on function public.set_my_business_primary_category(uuid,uuid) from public,anon;
grant execute on function public.set_my_business_primary_category(uuid,uuid) to authenticated;
