create or replace function public.check_business_contact_availability(
  p_email text,
  p_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_phone text := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), '');
  v_email_available boolean := true;
  v_phone_available boolean := true;
begin
  if v_owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if v_email is not null then
    select not (
      exists (
        select 1 from public.profiles p
        where p.id <> v_owner_id
          and lower(btrim(p.email::text)) = v_email
      )
      or exists (
        select 1 from public.businesses b
        where b.owner_profile_id <> v_owner_id
          and lower(btrim(coalesce(b.email, ''))) = v_email
      )
    ) into v_email_available;
  end if;

  if v_phone is not null then
    select not (
      exists (
        select 1 from public.profiles p
        where p.id <> v_owner_id
          and nullif(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), '') = v_phone
      )
      or exists (
        select 1 from public.businesses b
        where b.owner_profile_id <> v_owner_id
          and nullif(regexp_replace(coalesce(b.phone, ''), '[^0-9]', '', 'g'), '') = v_phone
      )
    ) into v_phone_available;
  end if;

  return jsonb_build_object(
    'email_available', v_email_available,
    'phone_available', v_phone_available
  );
end;
$$;

revoke all on function public.check_business_contact_availability(text, text) from public, anon;
grant execute on function public.check_business_contact_availability(text, text) to authenticated;
