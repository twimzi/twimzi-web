-- Global geocoding validation and branch location master integrity.
-- Backfills only exact, unique country/region/city matches; ambiguous records remain unassigned.

create or replace function public.normalize_location_key(p_value text)
returns text
language sql
immutable
parallel safe
set search_path = pg_catalog
as $$
  select lower(regexp_replace(trim(coalesce(p_value, '')), '[[:space:]]+', ' ', 'g'));
$$;

revoke all on function public.normalize_location_key(text) from public;

create or replace function public.sync_business_branch_location_master()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_country char(2);
  v_admin_country char(2);
  v_admin_name text;
  v_city_country char(2);
  v_city_admin uuid;
  v_city_count integer;
  v_city_id bigint;
begin
  -- Prefer existing normalized references, then resolve the country text.
  if new.location_country_code is null and new.location_admin1_id is not null then
    select country_code into v_country from public.location_admin1 where id = new.location_admin1_id;
    new.location_country_code := v_country;
  end if;

  if new.location_country_code is null and new.location_city_geoname_id is not null then
    select country_code into v_country from public.location_cities where geoname_id = new.location_city_geoname_id;
    new.location_country_code := v_country;
  end if;

  if new.location_country_code is null and public.normalize_location_key(new.country) <> '' then
    select iso2 into new.location_country_code
    from public.location_countries
    where normalized_name = public.normalize_location_key(new.country);
  end if;

  if new.location_country_code is null then
    if new.location_admin1_id is not null or new.location_city_geoname_id is not null then
      raise exception 'A branch location reference requires a valid country';
    end if;
    return new;
  end if;

  if new.location_admin1_id is not null then
    select country_code, normalized_name into v_admin_country, v_admin_name
    from public.location_admin1 where id = new.location_admin1_id;
    if not found or v_admin_country <> new.location_country_code then
      raise exception 'Branch region does not belong to the selected country';
    end if;
  elsif public.normalize_location_key(new.state) <> '' then
    select id into new.location_admin1_id
    from public.location_admin1
    where country_code = new.location_country_code
      and normalized_name = public.normalize_location_key(new.state);
  end if;

  if new.location_city_geoname_id is not null then
    select country_code, admin1_id into v_city_country, v_city_admin
    from public.location_cities where geoname_id = new.location_city_geoname_id;
    if not found or v_city_country <> new.location_country_code then
      raise exception 'Branch city does not belong to the selected country';
    end if;
    if new.location_admin1_id is not null and v_city_admin is distinct from new.location_admin1_id then
      raise exception 'Branch city does not belong to the selected region';
    end if;
    if new.location_admin1_id is null then
      new.location_admin1_id := v_city_admin;
    end if;
  elsif public.normalize_location_key(new.city) <> '' then
    select count(*), min(geoname_id) into v_city_count, v_city_id
    from public.location_cities
    where country_code = new.location_country_code
      and normalized_name = public.normalize_location_key(new.city)
      and (new.location_admin1_id is null or admin1_id = new.location_admin1_id);
    if v_city_count = 1 then
      new.location_city_geoname_id := v_city_id;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_business_branch_location_master() from public, anon, authenticated;

drop trigger if exists sync_business_branch_location_master on public.business_branches;
create trigger sync_business_branch_location_master
before insert or update on public.business_branches
for each row execute function public.sync_business_branch_location_master();

-- Re-run the resolver over existing branches. Ambiguous or unmatched names stay NULL.
update public.business_branches
set location_country_code = location_country_code
where deleted_at is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.business_branches'::regclass
      and conname = 'business_branches_coordinate_pair_check'
  ) then
    alter table public.business_branches
      add constraint business_branches_coordinate_pair_check
      check ((latitude is null) = (longitude is null)) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.business_branches'::regclass
      and conname = 'business_branches_coordinate_range_check'
  ) then
    alter table public.business_branches
      add constraint business_branches_coordinate_range_check
      check (
        (latitude is null or latitude between -90 and 90)
        and (longitude is null or longitude between -180 and 180)
      ) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.location_cities'::regclass
      and conname = 'location_cities_coordinate_pair_check'
  ) then
    alter table public.location_cities
      add constraint location_cities_coordinate_pair_check
      check ((latitude is null) = (longitude is null)) not valid;
  end if;
end;
$$;

alter table public.business_branches validate constraint business_branches_coordinate_pair_check;
alter table public.business_branches validate constraint business_branches_coordinate_range_check;
alter table public.location_cities validate constraint location_cities_coordinate_pair_check;
