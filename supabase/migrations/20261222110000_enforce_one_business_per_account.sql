-- Enforce one non-deleted business profile per authenticated account.
-- The per-user transaction lock makes simultaneous requests deterministic.
-- Existing duplicate records are deliberately left untouched for manual review.

alter function public.create_business(
  text, text, text, text, text, text, text, text, text, text, text, text,
  double precision, double precision
) rename to create_business_unchecked;

revoke all on function public.create_business_unchecked(
  text, text, text, text, text, text, text, text, text, text, text, text,
  double precision, double precision
) from public, anon, authenticated;

create function public.create_business(
  p_business_name text,
  p_business_type text,
  p_city text,
  p_description text default null,
  p_phone text default null,
  p_website text default null,
  p_address_line_1 text default null,
  p_address_line_2 text default null,
  p_landmark text default null,
  p_state text default null,
  p_country text default 'India',
  p_postal_code text default null,
  p_latitude double precision default null,
  p_longitude double precision default null
)
returns table(id uuid, slug text, business_code varchar)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing_status text;
  v_existing_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  select b.business_status::text, b.business_name
    into v_existing_status, v_existing_name
  from public.businesses b
  where b.owner_profile_id = v_user_id
    and b.deleted_at is null
  order by b.created_at asc
  limit 1;

  if found then
    if v_existing_status = 'pending' then
      raise exception 'Your business has already been submitted and is pending approval. Please wait for the admin decision. You cannot create another business while this listing is under review.';
    elsif v_existing_status = 'approved' then
      raise exception 'Your account already has an approved business listing. Manage your existing business instead of creating another listing.';
    elsif v_existing_status = 'rejected' then
      raise exception 'Your previous business listing was not approved. Edit and resubmit the existing business instead of creating a new one.';
    else
      raise exception 'Your account already has a business profile. Continue with that existing profile; one account can register only one business.';
    end if;
  end if;

  return query
  select created.id, created.slug, created.business_code
  from public.create_business_unchecked(
    p_business_name,
    p_business_type,
    p_city,
    p_description,
    p_phone,
    p_website,
    p_address_line_1,
    p_address_line_2,
    p_landmark,
    p_state,
    p_country,
    p_postal_code,
    p_latitude,
    p_longitude
  ) as created;
end;
$$;

revoke all on function public.create_business(
  text, text, text, text, text, text, text, text, text, text, text, text,
  double precision, double precision
) from public, anon;
grant execute on function public.create_business(
  text, text, text, text, text, text, text, text, text, text, text, text,
  double precision, double precision
) to authenticated;
