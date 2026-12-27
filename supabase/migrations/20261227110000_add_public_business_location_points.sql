-- Public, read-only coordinates for active head-office branches.
-- These coordinates belong to businesses, not visitors, and power proximity sorting
-- across the public discovery feeds.
create or replace function public.get_public_business_location_points()
returns table (
  business_id uuid,
  latitude double precision,
  longitude double precision,
  city text,
  state text,
  country text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select distinct on (b.id)
    b.id as business_id,
    br.latitude,
    br.longitude,
    nullif(trim(br.city), '') as city,
    nullif(trim(br.state), '') as state,
    nullif(trim(br.country), '') as country
  from public.businesses b
  join public.business_branches br on br.business_id = b.id
  where b.business_status = 'approved'::public.business_status
    and b.is_active = true
    and b.deleted_at is null
    and br.is_active = true
    and br.is_head_office = true
    and br.deleted_at is null
    and br.latitude between -90 and 90
    and br.longitude between -180 and 180
  order by b.id, br.created_at asc;
$function$;

revoke all on function public.get_public_business_location_points() from public;
grant execute on function public.get_public_business_location_points() to anon, authenticated;

comment on function public.get_public_business_location_points() is
  'Returns GPS coordinates and locality labels only for active head-office branches of approved public businesses; used for visitor-side proximity ranking.';
