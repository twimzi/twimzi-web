-- Persist normalized location references on business branches without rewriting legacy text addresses.
alter table public.business_branches
  add column if not exists location_country_code char(2) references public.location_countries(iso2) on update cascade,
  add column if not exists location_admin1_id uuid references public.location_admin1(id) on delete set null,
  add column if not exists location_city_geoname_id bigint references public.location_cities(geoname_id) on delete set null;
create index if not exists business_branches_location_country_idx on public.business_branches(location_country_code);
create index if not exists business_branches_location_admin1_idx on public.business_branches(location_admin1_id);
create index if not exists business_branches_location_city_idx on public.business_branches(location_city_geoname_id);

create or replace function public.set_my_business_branch_location_master(
  p_business_id uuid,
  p_country_code text,
  p_admin1_id uuid default null,
  p_city_geoname_id bigint default null
) returns void
language plpgsql security definer set search_path=public,pg_catalog as $$
declare v_country char(2); v_city_country char(2); v_city_admin uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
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
    if not found then raise exception 'The selected city is not in the location master'; end if;
    if v_city_country<>v_country then raise exception 'The selected city does not belong to the selected country'; end if;
    if p_admin1_id is not null and v_city_admin is distinct from p_admin1_id then
      raise exception 'The selected city does not belong to the selected state or region';
    end if;
    if p_admin1_id is null then p_admin1_id:=v_city_admin; end if;
  end if;
  update public.business_branches bb
  set location_country_code=v_country,location_admin1_id=p_admin1_id,location_city_geoname_id=p_city_geoname_id,updated_at=now()
  from public.businesses b
  where bb.business_id=p_business_id and b.id=bb.business_id and b.owner_profile_id=auth.uid()
    and b.deleted_at is null and bb.is_head_office=true and bb.deleted_at is null;
  if not found then raise exception 'Business branch not found or access denied' using errcode='42501'; end if;
end; $$;
revoke all on function public.set_my_business_branch_location_master(uuid,text,uuid,bigint) from public,anon;
grant execute on function public.set_my_business_branch_location_master(uuid,text,uuid,bigint) to authenticated;
