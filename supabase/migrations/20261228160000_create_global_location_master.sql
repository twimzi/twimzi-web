-- Global location reference master for Twimzi.
-- Source: GeoNames-derived world-cities dataset (CC BY 4.0); countries use ISO 3166-1 alpha-2.
create table if not exists public.location_countries (
  iso2 char(2) primary key,
  name text not null,
  normalized_name text not null unique,
  source text not null default 'ISO 3166-1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint location_countries_iso2_format check (iso2 ~ '^[A-Z]{2}$')
);
create table if not exists public.location_admin1 (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.location_countries(iso2) on update cascade,
  name text not null,
  normalized_name text not null,
  source_geoname_id bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(country_code, normalized_name),
  unique(country_code, source_geoname_id)
);
create table if not exists public.location_cities (
  geoname_id bigint primary key,
  country_code char(2) not null references public.location_countries(iso2) on update cascade,
  admin1_id uuid references public.location_admin1(id) on delete set null,
  name text not null,
  normalized_name text not null,
  latitude double precision,
  longitude double precision,
  population bigint,
  source text not null default 'GeoNames',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint location_cities_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint location_cities_longitude_range check (longitude is null or longitude between -180 and 180)
);
create index if not exists location_admin1_country_name_idx on public.location_admin1(country_code, normalized_name);
create index if not exists location_cities_country_name_idx on public.location_cities(country_code, normalized_name);
create index if not exists location_cities_admin1_name_idx on public.location_cities(admin1_id, normalized_name);
create index if not exists location_cities_name_trgm_idx on public.location_cities using gin (name gin_trgm_ops);
alter table public.location_countries enable row level security;
alter table public.location_admin1 enable row level security;
alter table public.location_cities enable row level security;
drop policy if exists "Public can read location countries" on public.location_countries;
create policy "Public can read location countries" on public.location_countries for select to anon, authenticated using (true);
drop policy if exists "Public can read location admin1" on public.location_admin1;
create policy "Public can read location admin1" on public.location_admin1 for select to anon, authenticated using (true);
drop policy if exists "Public can read location cities" on public.location_cities;
create policy "Public can read location cities" on public.location_cities for select to anon, authenticated using (true);
grant select on public.location_countries, public.location_admin1, public.location_cities to anon, authenticated;
create or replace function public.search_location_master(
  p_query text default null,
  p_country_code text default null,
  p_admin1_id uuid default null,
  p_limit integer default 20
) returns table(
  geoname_id bigint, city_name text, country_code text, country_name text,
  admin1_id uuid, admin1_name text, latitude double precision, longitude double precision
)
language sql stable security definer set search_path=public,pg_catalog as $$
  select c.geoname_id,c.name,c.country_code::text,co.name,c.admin1_id,a.name,c.latitude,c.longitude
  from public.location_cities c
  join public.location_countries co on co.iso2=c.country_code
  left join public.location_admin1 a on a.id=c.admin1_id
  where (nullif(trim(coalesce(p_query,'')),'') is null
      or c.name ilike '%'||trim(p_query)||'%'
      or c.normalized_name like lower(trim(p_query))||'%')
    and (p_country_code is null or c.country_code=upper(p_country_code))
    and (p_admin1_id is null or c.admin1_id=p_admin1_id)
  order by case when lower(c.name)=lower(trim(coalesce(p_query,''))) then 0 else 1 end,
    c.population desc nulls last,c.name
  limit greatest(1,least(coalesce(p_limit,20),100));
$$;
revoke all on function public.search_location_master(text,text,uuid,integer) from public;
grant execute on function public.search_location_master(text,text,uuid,integer) to anon,authenticated;
comment on table public.location_countries is 'ISO 3166-1 alpha-2 country reference data.';
comment on table public.location_admin1 is 'Country-scoped first-level administrative divisions; same names may exist in different countries.';
comment on table public.location_cities is 'GeoNames populated places and capitals; city identity is source geoname_id, names are parent-scoped.';
