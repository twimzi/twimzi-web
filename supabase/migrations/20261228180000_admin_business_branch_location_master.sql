-- Allow super admins to persist validated global location master references on a business head-office branch.
create or replace function public.admin_set_business_branch_location_master(
  p_business_id uuid,
  p_country_code text,
  p_admin1_id uuid default null,
  p_city_geoname_id bigint default null
) returns void
language plpgsql security definer set search_path=public,pg_catalog as $$
declare v_country char(2); v_city_country char(2); v_city_admin uuid;
begin
  if auth.uid() is null or not coalesce(public.is_super_admin(), false) then
    raise exception 'Super admin access required' using errcode='42501';
  end if;
  v_country := upper(trim(coalesce(p_country_code,'')));
  if not exists(select 1 from public.location_countries where iso2=v_country) then
    raise exception 'Choose a valid country from the location master';
  end if;
  if p_admin1_id is not null and not exists(
    select 1 from public.location_admin1 where id=p_admin1_id and country_code=v_country
  ) then raise exception 'The selected state or region does not belong to the selected country'; end if;
  if p_city_geoname_id is not null then
    select country_code,admin1_id into v_city_country,v_city_admin
    from public.location_cities where geoname_id=p_city_geoname_id;
    if not found or v_city_country<>v_country then raise exception 'The selected city does not belong to the selected country'; end if;
    if p_admin1_id is not null and v_city_admin is distinct from p_admin1_id then
      raise exception 'The selected city does not belong to the selected state or region';
    end if;
    if p_admin1_id is null then p_admin1_id:=v_city_admin; end if;
  end if;
  update public.business_branches bb
  set location_country_code=v_country, location_admin1_id=p_admin1_id,
      location_city_geoname_id=p_city_geoname_id, updated_at=now()
  where bb.business_id=p_business_id and bb.is_head_office=true and bb.deleted_at is null
    and exists(select 1 from public.businesses b where b.id=bb.business_id and b.deleted_at is null);
  if not found then raise exception 'Business head-office branch not found'; end if;
end; $$;
revoke all on function public.admin_set_business_branch_location_master(uuid,text,uuid,bigint) from public,anon;
grant execute on function public.admin_set_business_branch_location_master(uuid,text,uuid,bigint) to authenticated;
