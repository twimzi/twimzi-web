-- Unified, country-aware public location discovery.
-- Keep existing RPC signatures intact for current web/mobile clients.

create index if not exists idx_business_branches_location_normalized_active
  on public.business_branches (
    lower(btrim(city)),
    lower(btrim(state)),
    lower(btrim(country))
  )
  where is_active = true and deleted_at is null;

create index if not exists idx_business_branches_gps_active
  on public.business_branches (latitude, longitude)
  where is_active = true and deleted_at is null
    and latitude between -90 and 90
    and longitude between -180 and 180;

create or replace function public.get_public_business_location_options()
returns table (
  city text,
  state text,
  country text,
  business_count bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select
    min(nullif(btrim(br.city), '')) as city,
    min(nullif(btrim(br.state), '')) as state,
    min(nullif(btrim(br.country), '')) as country,
    count(distinct b.id)::bigint as business_count
  from public.business_branches br
  join public.businesses b on b.id = br.business_id
  where br.is_active = true
    and br.deleted_at is null
    and nullif(btrim(br.city), '') is not null
    and nullif(btrim(br.state), '') is not null
    and nullif(btrim(br.country), '') is not null
    and b.is_active = true
    and b.deleted_at is null
    and b.business_status = 'approved'::public.business_status
  group by lower(btrim(br.city)), lower(btrim(br.state)), lower(btrim(br.country))
  order by lower(min(btrim(br.country))), lower(min(btrim(br.state))), lower(min(btrim(br.city)));
$function$;

create or replace function public.discover_public_businesses_by_location(
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_city text default null,
  p_state text default null,
  p_country text default null,
  p_radius_meters integer default 25000,
  p_search text default null,
  p_limit integer default 24,
  p_offset integer default 0
)
returns table (
  business_id uuid,
  branch_id uuid,
  business_name text,
  business_slug text,
  branch_name text,
  city text,
  state text,
  country text,
  latitude double precision,
  longitude double precision,
  distance_meters double precision,
  location_tier integer
)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  with input as (
    select
      case when p_latitude between -90 and 90 then p_latitude end as lat,
      case when p_longitude between -180 and 180 then p_longitude end as lng,
      nullif(lower(btrim(p_city)), '') as city,
      nullif(lower(btrim(p_state)), '') as state,
      nullif(lower(btrim(p_country)), '') as country,
      least(greatest(coalesce(p_radius_meters, 25000), 1000), 100000)::double precision as radius,
      nullif(btrim(p_search), '') as search
  ),
  branch_candidates as (
    select
      b.id as business_id, br.id as branch_id, b.business_name, b.slug as business_slug,
      coalesce(nullif(btrim(br.branch_name), ''), b.business_name) as branch_name,
      nullif(btrim(br.city), '') as city, nullif(btrim(br.state), '') as state,
      nullif(btrim(br.country), '') as country, br.latitude, br.longitude,
      b.is_featured, coalesce(b.priority_score, 0) as priority_score,
      coalesce(b.total_followers, 0) as total_followers, br.is_head_office, br.created_at,
      case
        when i.lat is not null and i.lng is not null
          and br.latitude between -90 and 90 and br.longitude between -180 and 180
        then (6371000.0 * acos(least(1.0, greatest(-1.0,
          cos(radians(i.lat)) * cos(radians(br.latitude)) *
          cos(radians(br.longitude) - radians(i.lng)) +
          sin(radians(i.lat)) * sin(radians(br.latitude))
        ))))::double precision
        else null
      end as distance_meters,
      case
        when i.lat is not null and i.lng is not null
          and br.latitude between -90 and 90 and br.longitude between -180 and 180
          and (6371000.0 * acos(least(1.0, greatest(-1.0,
            cos(radians(i.lat)) * cos(radians(br.latitude)) *
            cos(radians(br.longitude) - radians(i.lng)) +
            sin(radians(i.lat)) * sin(radians(br.latitude))
          ))) <= i.radius then 0
        when i.city is not null and lower(btrim(coalesce(br.city, ''))) = i.city
          and (i.state is null or lower(btrim(coalesce(br.state, ''))) = i.state)
          and (i.country is null or lower(btrim(coalesce(br.country, ''))) = i.country) then 1
        when i.state is not null and lower(btrim(coalesce(br.state, ''))) = i.state
          and (i.country is null or lower(btrim(coalesce(br.country, ''))) = i.country) then 2
        when i.country is not null and lower(btrim(coalesce(br.country, ''))) = i.country then 3
        else 4
      end as location_tier
    from public.business_branches br
    join public.businesses b on b.id = br.business_id
    cross join input i
    where br.is_active = true and br.deleted_at is null
      and b.is_active = true and b.deleted_at is null
      and b.business_status = 'approved'::public.business_status
      and (
        i.search is null or b.business_name ilike '%' || i.search || '%'
        or coalesce(b.business_type, '') ilike '%' || i.search || '%'
        or coalesce(b.description, '') ilike '%' || i.search || '%'
        or coalesce(br.branch_name, '') ilike '%' || i.search || '%'
        or coalesce(br.city, '') ilike '%' || i.search || '%'
      )
  ),
  ranked_branches as (
    select bc.*, row_number() over (
      partition by bc.business_id
      order by bc.location_tier, bc.distance_meters asc nulls last,
        bc.is_head_office desc, bc.created_at asc, bc.branch_id
    ) as branch_rank
    from branch_candidates bc
  )
  select rb.business_id, rb.branch_id, rb.business_name, rb.business_slug, rb.branch_name,
    rb.city, rb.state, rb.country, rb.latitude, rb.longitude, rb.distance_meters, rb.location_tier
  from ranked_branches rb
  where rb.branch_rank = 1
  order by rb.location_tier, rb.distance_meters asc nulls last, rb.is_featured desc,
    rb.priority_score desc, rb.total_followers desc, rb.business_name, rb.business_id
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

revoke all on function public.get_public_business_location_options() from public;
revoke all on function public.discover_public_businesses_by_location(double precision, double precision, text, text, text, integer, text, integer, integer) from public;
grant execute on function public.get_public_business_location_options() to anon, authenticated;
grant execute on function public.discover_public_businesses_by_location(double precision, double precision, text, text, text, integer, text, integer, integer) to anon, authenticated;
