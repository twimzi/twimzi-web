-- Block .fyi email domains at the database boundary so browser-side validation
-- cannot be bypassed by direct API calls or alternate registration paths.

create or replace function public.reject_fyi_email_domain()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_email text;
  v_owner_email text;
begin
  if tg_table_name = 'profiles' then
    v_email := lower(btrim(coalesce(new.email, '')));
    if v_email ~ '@[^@[:space:]]+\.fyi$' then
      raise exception 'Email addresses ending in .fyi are not accepted on Twimzi. Please use another email address.'
        using errcode = '23514';
    end if;
  elsif tg_table_name = 'businesses' then
    v_email := lower(btrim(coalesce(new.email, '')));

    if v_email ~ '@[^@[:space:]]+\.fyi$' then
      raise exception 'Email addresses ending in .fyi are not accepted on Twimzi. Please use another email address.'
        using errcode = '23514';
    end if;

    select lower(btrim(coalesce(p.email, '')))
      into v_owner_email
      from public.profiles p
      where p.id = new.owner_profile_id;

    if coalesce(v_owner_email, '') ~ '@[^@[:space:]]+\.fyi$' then
      raise exception 'Email addresses ending in .fyi are not accepted on Twimzi. Please use another email address.'
        using errcode = '23514';
    end if;
  else
    raise exception 'FYI email validation trigger attached to unsupported table %', tg_table_name;
  end if;

  return new;
end;
$$;

revoke all on function public.reject_fyi_email_domain() from public;

drop trigger if exists profiles_reject_fyi_email_domain on public.profiles;
create trigger profiles_reject_fyi_email_domain
before insert or update of email on public.profiles
for each row execute function public.reject_fyi_email_domain();

drop trigger if exists businesses_reject_fyi_email_domain on public.businesses;
create trigger businesses_reject_fyi_email_domain
before insert or update of email, owner_profile_id on public.businesses
for each row execute function public.reject_fyi_email_domain();
