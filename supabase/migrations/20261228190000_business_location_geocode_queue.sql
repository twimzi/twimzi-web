-- Systemic branch geocoding queue. Exact user-provided coordinates are never overwritten.
alter table public.business_branches
  add column if not exists location_coordinate_source text,
  add column if not exists location_coordinate_accuracy text;

alter table public.business_branches
  drop constraint if exists business_branches_location_coordinate_source_check,
  add constraint business_branches_location_coordinate_source_check
    check (location_coordinate_source is null or location_coordinate_source in ('gps','address_selection','user_supplied','photon','legacy')),
  drop constraint if exists business_branches_location_coordinate_accuracy_check,
  add constraint business_branches_location_coordinate_accuracy_check
    check (location_coordinate_accuracy is null or location_coordinate_accuracy in ('exact','approximate','unknown'));

update public.business_branches
set location_coordinate_source = coalesce(location_coordinate_source, 'legacy'),
    location_coordinate_accuracy = coalesce(location_coordinate_accuracy, 'unknown')
where latitude is not null and longitude is not null
  and (location_coordinate_source is null or location_coordinate_accuracy is null);

create or replace function public.invalidate_stale_photon_branch_coordinates()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $
begin
  if old.location_coordinate_source = 'photon' and (
    old.address_line_1 is distinct from new.address_line_1 or
    old.address_line_2 is distinct from new.address_line_2 or
    old.landmark is distinct from new.landmark or
    old.city is distinct from new.city or
    old.state is distinct from new.state or
    old.country is distinct from new.country or
    old.postal_code is distinct from new.postal_code
  ) then
    new.latitude := null;
    new.longitude := null;
    new.location_coordinate_source := null;
    new.location_coordinate_accuracy := null;
  end if;
  return new;
end;
$;

drop trigger if exists trg_invalidate_stale_photon_branch_coordinates on public.business_branches;
create trigger trg_invalidate_stale_photon_branch_coordinates
before update of address_line_1,address_line_2,landmark,city,state,country,postal_code
on public.business_branches
for each row execute function public.invalidate_stale_photon_branch_coordinates();

create or replace function public.set_branch_coordinate_provenance()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $
begin
  if new.latitude between -90 and 90 and new.longitude between -180 and 180
     and new.location_coordinate_source is null then
    new.location_coordinate_source := 'user_supplied';
    new.location_coordinate_accuracy := coalesce(new.location_coordinate_accuracy, 'unknown');
  end if;
  return new;
end;
$;

drop trigger if exists trg_set_branch_coordinate_provenance on public.business_branches;
create trigger trg_set_branch_coordinate_provenance
before insert or update of latitude,longitude on public.business_branches
for each row execute function public.set_branch_coordinate_provenance();

create table if not exists public.business_location_geocode_queue (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null unique references public.business_branches(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','processing','completed','failed','cancelled')),
  attempts integer not null default 0 check (attempts between 0 and 10),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  completed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists business_location_geocode_queue_pending_idx
  on public.business_location_geocode_queue(next_attempt_at, created_at)
  where status in ('pending','processing');

alter table public.business_location_geocode_queue enable row level security;
revoke all on public.business_location_geocode_queue from public, anon, authenticated;
grant select, insert, update, delete on public.business_location_geocode_queue to service_role;

create or replace function public.enqueue_business_branch_geocode()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.deleted_at is not null or new.is_active is not true then
    update public.business_location_geocode_queue
      set status='cancelled', locked_at=null, updated_at=now()
      where branch_id=new.id and status in ('pending','processing');
    return new;
  end if;

  if new.latitude between -90 and 90 and new.longitude between -180 and 180 then
    update public.business_location_geocode_queue
      set status='completed', locked_at=null, completed_at=coalesce(completed_at,now()), updated_at=now()
      where branch_id=new.id and status in ('pending','processing');
    return new;
  end if;

  if nullif(btrim(coalesce(new.city,'')),'') is null
     or nullif(btrim(coalesce(new.country,'')),'') is null then
    return new;
  end if;

  insert into public.business_location_geocode_queue(branch_id,status,attempts,next_attempt_at,created_at,updated_at)
  values(new.id,'pending',0,now(),now(),now())
  on conflict(branch_id) do update
    set status='pending',
        attempts=case when public.business_location_geocode_queue.status in ('completed','failed','cancelled') then 0 else public.business_location_geocode_queue.attempts end,
        next_attempt_at=now(), locked_at=null, completed_at=null, last_error=null, updated_at=now();
  return new;
end;
$$;

drop trigger if exists trg_enqueue_business_branch_geocode on public.business_branches;
create trigger trg_enqueue_business_branch_geocode
after insert or update of
  address_line_1,address_line_2,landmark,city,state,country,postal_code,
  latitude,longitude,location_country_code,location_admin1_id,location_city_geoname_id,
  is_active,deleted_at
on public.business_branches
for each row execute function public.enqueue_business_branch_geocode();

create or replace function public.claim_business_location_geocode_jobs(p_limit integer default 10, p_owner_profile_id uuid default null)
returns table(queue_id uuid, branch_id uuid, attempts integer)
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  with candidates as (
    select q.id
    from public.business_location_geocode_queue q
    where (p_owner_profile_id is null or exists (
      select 1 from public.business_branches bb
      join public.businesses b on b.id=bb.business_id
      where bb.id=q.branch_id and b.owner_profile_id=p_owner_profile_id
        and b.deleted_at is null and bb.deleted_at is null
    ))
      and (
      (q.status='pending' and q.next_attempt_at<=now())
      or (q.status='processing' and q.locked_at < now() - interval '15 minutes')
    )
      and q.attempts < 5
    order by q.next_attempt_at, q.created_at
    limit least(greatest(coalesce(p_limit,10),1),25)
    for update skip locked
  ),
  claimed as (
    update public.business_location_geocode_queue q
    set status='processing', locked_at=now(), attempts=q.attempts+1, updated_at=now()
    from candidates c
    where q.id=c.id
    returning q.id, q.branch_id, q.attempts
  )
  select claimed.id, claimed.branch_id, claimed.attempts from claimed;
$$;

revoke all on function public.invalidate_stale_photon_branch_coordinates() from public, anon, authenticated;
revoke all on function public.set_branch_coordinate_provenance() from public, anon, authenticated;
revoke all on function public.enqueue_business_branch_geocode() from public, anon, authenticated;
revoke all on function public.claim_business_location_geocode_jobs(integer,uuid) from public, anon, authenticated;
grant execute on function public.claim_business_location_geocode_jobs(integer,uuid) to service_role;

-- Queue every existing active branch that lacks a complete coordinate pair.
insert into public.business_location_geocode_queue(branch_id)
select bb.id
from public.business_branches bb
join public.businesses b on b.id=bb.business_id
where bb.is_active is true and bb.deleted_at is null
  and b.is_active is true and b.deleted_at is null
  and (bb.latitude is null or bb.longitude is null)
  and nullif(btrim(coalesce(bb.city,'')),'') is not null
  and nullif(btrim(coalesce(bb.country,'')),'') is not null
on conflict(branch_id) do nothing;

comment on column public.business_branches.location_coordinate_accuracy is
  'exact for device/user-supplied coordinates; approximate for geocoder-derived coordinates; unknown for legacy coordinates.';
comment on table public.business_location_geocode_queue is
  'Retryable queue for missing branch coordinates; geocoder results are stored as approximate and never overwrite existing coordinates.';
