-- Enforce global contact uniqueness while allowing a user and their own
-- business listing to share the same email address and phone number.
-- Existing historical duplicates are intentionally not rewritten by this migration.

create or replace function public.enforce_owner_aware_contact_uniqueness()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_owner_id uuid;
  v_email text;
  v_phone text;
  v_email_key bigint;
  v_phone_key bigint;
  v_lock_key bigint;
begin
  if tg_table_name = 'profiles' then
    v_owner_id := new.id;
    v_email := nullif(lower(btrim(coalesce(new.email, ''))), '');
    v_phone := nullif(regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g'), '');

    if tg_op = 'UPDATE' then
      if v_email is not distinct from nullif(lower(btrim(coalesce(old.email, ''))), '') then
        v_email := null;
      end if;
      if v_phone is not distinct from nullif(regexp_replace(coalesce(old.phone, ''), '[^0-9]', '', 'g'), '') then
        v_phone := null;
      end if;
      if v_email is null and v_phone is null then return new; end if;
    end if;
  elsif tg_table_name = 'businesses' then
    v_owner_id := new.owner_profile_id;
    v_email := nullif(lower(btrim(coalesce(new.email, ''))), '');
    v_phone := nullif(regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g'), '');

    if tg_op = 'UPDATE' and v_owner_id is not distinct from old.owner_profile_id then
      if v_email is not distinct from nullif(lower(btrim(coalesce(old.email, ''))), '') then
        v_email := null;
      end if;
      if v_phone is not distinct from nullif(regexp_replace(coalesce(old.phone, ''), '[^0-9]', '', 'g'), '') then
        v_phone := null;
      end if;
      if v_email is null and v_phone is null then return new; end if;
    end if;
  else
    raise exception 'Contact uniqueness trigger attached to unsupported table %', tg_table_name;
  end if;

  v_email_key := case when v_email is not null
    then hashtextextended('twimzi-contact-email:' || v_email, 0) end;
  v_phone_key := case when v_phone is not null
    then hashtextextended('twimzi-contact-phone:' || v_phone, 0) end;

  -- Serialize writes for matching contact values to prevent concurrent
  -- inserts from bypassing the cross-table checks.
  for v_lock_key in
    select distinct lock_key
    from unnest(array[v_email_key, v_phone_key]) as lock_keys(lock_key)
    where lock_key is not null
    order by lock_key
  loop
    perform pg_advisory_xact_lock(v_lock_key);
  end loop;

  if v_email is not null then
    if exists (
      select 1 from public.profiles p
      where p.id <> v_owner_id
        and lower(btrim(p.email)) = v_email
    ) or exists (
      select 1 from public.businesses b
      where b.owner_profile_id <> v_owner_id
        and lower(btrim(coalesce(b.email, ''))) = v_email
    ) then
      raise exception 'This email address is already registered.'
        using errcode = '23505';
    end if;
  end if;

  if v_phone is not null then
    if exists (
      select 1 from public.profiles p
      where p.id <> v_owner_id
        and nullif(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), '') = v_phone
    ) or exists (
      select 1 from public.businesses b
      where b.owner_profile_id <> v_owner_id
        and nullif(regexp_replace(coalesce(b.phone, ''), '[^0-9]', '', 'g'), '') = v_phone
    ) then
      raise exception 'This mobile number is already registered.'
        using errcode = '23505';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_owner_aware_contact_uniqueness() from public;

drop trigger if exists profiles_owner_aware_contact_uniqueness on public.profiles;
create trigger profiles_owner_aware_contact_uniqueness
before insert or update of email, phone on public.profiles
for each row execute function public.enforce_owner_aware_contact_uniqueness();

drop trigger if exists businesses_owner_aware_contact_uniqueness on public.businesses;
create trigger businesses_owner_aware_contact_uniqueness
before insert or update of email, phone, owner_profile_id on public.businesses
for each row execute function public.enforce_owner_aware_contact_uniqueness();
