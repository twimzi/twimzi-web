-- Expose only WhatsApp contact details for approved public business profiles.
-- The public directory must not query the businesses table directly because its RLS
-- policy intentionally limits row access to business owners.
create or replace function public.get_public_business_contacts(p_business_ids uuid[])
returns table (business_id uuid, whatsapp_number text)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select b.id, nullif(trim(b.whatsapp_number), '')
  from public.businesses b
  where b.id = any(coalesce(p_business_ids, '{}'::uuid[]))
    and b.is_active = true
    and b.deleted_at is null
    and b.business_status = 'approved'::public.business_status
    and nullif(trim(b.whatsapp_number), '') is not null;
$function$;

revoke all on function public.get_public_business_contacts(uuid[]) from public;
grant execute on function public.get_public_business_contacts(uuid[]) to anon, authenticated;

-- Return the live count of published public profiles without exposing table rows.
create or replace function public.get_public_business_count()
returns integer
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select count(*)::integer
  from public.businesses b
  where b.is_active = true
    and b.deleted_at is null
    and b.business_status = 'approved'::public.business_status;
$function$;

revoke all on function public.get_public_business_count() from public;
grant execute on function public.get_public_business_count() to anon, authenticated;
