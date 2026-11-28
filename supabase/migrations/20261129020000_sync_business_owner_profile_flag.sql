create or replace function public.sync_business_owner_profile_flag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.owner_profile_id is not null then
    update public.profiles
       set is_business = true
     where id = new.owner_profile_id
       and coalesce(is_business, false) = false;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_business_owner_profile_flag() from public, anon, authenticated;

drop trigger if exists trg_sync_business_owner_profile_flag on public.businesses;

create trigger trg_sync_business_owner_profile_flag
after insert or update of owner_profile_id on public.businesses
for each row
execute function public.sync_business_owner_profile_flag();

update public.profiles p
   set is_business = true
 where coalesce(p.is_business, false) = false
   and exists (
     select 1
       from public.businesses b
      where b.owner_profile_id = p.id
        and coalesce(b.is_active, true) = true
        and b.deleted_at is null
   );
