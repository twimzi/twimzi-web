create or replace function public.admin_create_category(
  p_parent_id uuid,
  p_category_code text,
  p_category_name text,
  p_slug text,
  p_description text,
  p_icon_name text,
  p_sort_order integer,
  p_is_featured boolean,
  p_is_searchable boolean,
  p_seo_title text,
  p_seo_description text,
  p_is_active boolean
)
returns public.categories
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.categories;
begin
  if auth.uid() is null or not public.is_super_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  if nullif(trim(coalesce(p_category_code, '')), '') is null then
    raise exception 'Category code is required';
  end if;
  if nullif(trim(coalesce(p_category_name, '')), '') is null then
    raise exception 'Category name is required';
  end if;

  if exists (
    select 1 from public.categories c
    where c.deleted_at is null
      and lower(c.category_code) = lower(trim(p_category_code))
  ) then
    raise exception 'Category code already exists';
  end if;

  if nullif(trim(coalesce(p_slug, '')), '') is not null and exists (
    select 1 from public.categories c
    where c.deleted_at is null
      and lower(c.slug) = lower(trim(p_slug))
  ) then
    raise exception 'Category slug already exists';
  end if;

  if p_parent_id is not null and not exists (
    select 1 from public.categories parent
    where parent.id = p_parent_id and parent.deleted_at is null
      and parent.is_active
  ) then
    raise exception 'Parent category does not exist or is inactive';
  end if;

  insert into public.categories (
    parent_id, category_code, category_name, slug, description,
    icon_name, sort_order, is_featured, is_searchable,
    seo_title, seo_description, is_active, created_by, updated_by
  )
  values (
    p_parent_id, upper(trim(p_category_code)), trim(p_category_name),
    nullif(trim(coalesce(p_slug, '')), ''),
    nullif(trim(coalesce(p_description, '')), ''),
    nullif(trim(coalesce(p_icon_name, '')), ''),
    greatest(coalesce(p_sort_order, 0), 0),
    coalesce(p_is_featured, false), coalesce(p_is_searchable, true),
    nullif(trim(coalesce(p_seo_title, '')), ''),
    nullif(trim(coalesce(p_seo_description, '')), ''),
    coalesce(p_is_active, true), auth.uid(), auth.uid()
  )
  returning * into v_row;

  perform public.admin_write_audit_log(
    'CATEGORIES', 'CREATE', 'categories', v_row.id,
    '{}'::jsonb, to_jsonb(v_row)
  );

  return v_row;
end;
$$;

revoke all on function public.admin_create_category(uuid,text,text,text,text,text,integer,boolean,boolean,text,text,boolean) from public, anon;
grant execute on function public.admin_create_category(uuid,text,text,text,text,text,integer,boolean,boolean,text,text,boolean) to authenticated;
