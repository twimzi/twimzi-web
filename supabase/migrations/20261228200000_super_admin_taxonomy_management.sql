-- Central Super Admin taxonomy management for business, service, offer, product and business-type masters.
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS category_type text NOT NULL DEFAULT 'business';

ALTER TABLE public.categories
  DROP CONSTRAINT IF EXISTS categories_category_type_check;
ALTER TABLE public.categories
  ADD CONSTRAINT categories_category_type_check
  CHECK (category_type IN ('business', 'service', 'offer'));

ALTER TABLE public.business_types
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

ALTER TABLE public.business_types ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read active business types" ON public.business_types;
CREATE POLICY "Anyone can read active business types"
  ON public.business_types FOR SELECT TO anon, authenticated
  USING (is_active = true AND deleted_at IS NULL);
GRANT SELECT ON public.business_types TO anon, authenticated;

ALTER TABLE public.product_categories
  ADD COLUMN IF NOT EXISTS category_code text,
  ADD COLUMN IF NOT EXISTS icon_name text,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text;

CREATE UNIQUE INDEX IF NOT EXISTS business_types_active_code_uidx
  ON public.business_types (lower(code)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS taxonomy_product_category_active_code_uidx
  ON public.product_categories (lower(category_code))
  WHERE deleted_at IS NULL AND category_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS categories_type_parent_sort_idx
  ON public.categories (category_type, parent_id, sort_order)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS product_categories_parent_sort_idx
  ON public.product_categories (parent_category_id, display_order)
  WHERE deleted_at IS NULL;

-- Preserve every existing business type string as a manageable master record.
INSERT INTO public.business_types (code, name, sort_order, is_active)
SELECT
  'BT_' || upper(substr(md5(lower(btrim(b.business_type))), 1, 12)),
  min(btrim(b.business_type)),
  0,
  true
FROM public.businesses b
WHERE b.deleted_at IS NULL
  AND nullif(btrim(b.business_type), '') IS NOT NULL
GROUP BY lower(btrim(b.business_type))
ON CONFLICT DO NOTHING;

UPDATE public.businesses b
SET business_type_id = bt.id
FROM public.business_types bt
WHERE b.business_type_id IS NULL
  AND b.deleted_at IS NULL
  AND lower(btrim(b.business_type)) = lower(btrim(bt.name))
  AND bt.deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.admin_list_taxonomy(
  p_type text,
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid, parent_id uuid, code text, name text, slug text,
  description text, icon_name text, sort_order integer,
  is_active boolean, is_featured boolean, seo_title text,
  seo_description text, usage_count bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super admin access required' USING errcode = '42501';
  END IF;
  IF p_type NOT IN ('business', 'service', 'offer', 'product', 'business_type') THEN
    RAISE EXCEPTION 'Unsupported taxonomy type';
  END IF;

  IF p_type = 'business_type' THEN
    RETURN QUERY
    SELECT bt.id, NULL::uuid, bt.code::text, bt.name, NULL::text,
      bt.description, bt.icon_name::text, bt.sort_order, bt.is_active,
      false, NULL::text, NULL::text,
      (SELECT count(*) FROM public.businesses b WHERE b.business_type_id = bt.id AND b.deleted_at IS NULL)
    FROM public.business_types bt
    WHERE bt.deleted_at IS NULL
      AND (p_search IS NULL OR bt.name ILIKE '%'||p_search||'%' OR bt.code ILIKE '%'||p_search||'%')
    ORDER BY bt.sort_order, bt.name
    LIMIT LEAST(GREATEST(coalesce(p_limit,100),1),500) OFFSET GREATEST(coalesce(p_offset,0),0);
  ELSIF p_type = 'product' THEN
    RETURN QUERY
    SELECT pc.id, pc.parent_category_id, pc.category_code, pc.category_name, pc.slug,
      pc.description, pc.icon_name, coalesce(pc.display_order,0), coalesce(pc.is_active,true),
      pc.is_featured, pc.seo_title, pc.seo_description,
      (SELECT count(*) FROM public.products p WHERE p.product_category_id=pc.id AND p.deleted_at IS NULL)
    FROM public.product_categories pc
    WHERE pc.deleted_at IS NULL
      AND (p_search IS NULL OR pc.category_name ILIKE '%'||p_search||'%' OR pc.slug ILIKE '%'||p_search||'%' OR coalesce(pc.category_code,'') ILIKE '%'||p_search||'%')
    ORDER BY pc.parent_category_id NULLS FIRST, pc.display_order, pc.category_name
    LIMIT LEAST(GREATEST(coalesce(p_limit,100),1),500) OFFSET GREATEST(coalesce(p_offset,0),0);
  ELSE
    RETURN QUERY
    SELECT c.id, c.parent_id, c.category_code::text, c.category_name, c.slug,
      c.description, c.icon_name::text, c.sort_order, c.is_active, c.is_featured,
      c.seo_title, c.seo_description,
      CASE p_type
        WHEN 'business' THEN (SELECT count(*) FROM public.business_categories bc WHERE bc.category_id=c.id AND bc.deleted_at IS NULL)
        WHEN 'service' THEN (SELECT count(*) FROM public.services s WHERE s.category_id=c.id AND s.deleted_at IS NULL)
        WHEN 'offer' THEN (SELECT count(*) FROM public.offers o WHERE o.category_id=c.id AND o.deleted_at IS NULL)
        ELSE 0
      END::bigint
    FROM public.categories c
    WHERE c.category_type=p_type AND c.deleted_at IS NULL
      AND (p_search IS NULL OR c.category_name ILIKE '%'||p_search||'%' OR c.category_code ILIKE '%'||p_search||'%' OR coalesce(c.slug,'') ILIKE '%'||p_search||'%')
    ORDER BY c.parent_id NULLS FIRST, c.sort_order, c.category_name
    LIMIT LEAST(GREATEST(coalesce(p_limit,100),1),500) OFFSET GREATEST(coalesce(p_offset,0),0);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_save_taxonomy(
  p_type text, p_id uuid DEFAULT NULL, p_parent_id uuid DEFAULT NULL,
  p_code text DEFAULT NULL, p_name text DEFAULT NULL, p_slug text DEFAULT NULL,
  p_description text DEFAULT NULL, p_icon_name text DEFAULT NULL,
  p_sort_order integer DEFAULT 0, p_is_active boolean DEFAULT true,
  p_is_featured boolean DEFAULT false, p_seo_title text DEFAULT NULL,
  p_seo_description text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE v_id uuid; v_slug text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super admin access required' USING errcode = '42501';
  END IF;
  IF p_type NOT IN ('business','service','offer','product','business_type') THEN
    RAISE EXCEPTION 'Unsupported taxonomy type';
  END IF;
  IF nullif(btrim(p_name),'') IS NULL THEN RAISE EXCEPTION 'Name is required'; END IF;
  IF coalesce(p_sort_order,0) < 0 THEN RAISE EXCEPTION 'Sort order cannot be negative'; END IF;
  v_slug := nullif(lower(regexp_replace(coalesce(nullif(btrim(p_slug),''),p_name), '[^a-zA-Z0-9]+', '-', 'g')),'');
  v_slug := nullif(trim(both '-' from v_slug), '');

  IF p_parent_id IS NOT NULL AND p_type='product' THEN
    IF p_parent_id=p_id OR NOT EXISTS (
      SELECT 1 FROM public.product_categories pc WHERE pc.id=p_parent_id
        AND pc.deleted_at IS NULL AND pc.is_active
    ) THEN RAISE EXCEPTION 'Choose an active product parent category'; END IF;
    IF p_id IS NOT NULL AND EXISTS (
      WITH RECURSIVE descendants(id) AS (
        SELECT pc.id FROM public.product_categories pc WHERE pc.parent_category_id=p_id AND pc.deleted_at IS NULL
        UNION
        SELECT child.id FROM public.product_categories child JOIN descendants d ON child.parent_category_id=d.id WHERE child.deleted_at IS NULL
      ) SELECT 1 FROM descendants WHERE id=p_parent_id
    ) THEN RAISE EXCEPTION 'A category cannot be moved below its own descendant'; END IF;
  ELSIF p_parent_id IS NOT NULL AND p_type IN ('business','service','offer') THEN
    IF p_parent_id=p_id OR NOT EXISTS (
      SELECT 1 FROM public.categories c WHERE c.id=p_parent_id
        AND c.category_type=p_type AND c.deleted_at IS NULL AND c.is_active
    ) THEN RAISE EXCEPTION 'Choose an active parent in the same category type'; END IF;
    IF p_id IS NOT NULL AND EXISTS (
      WITH RECURSIVE descendants(id) AS (
        SELECT c.id FROM public.categories c WHERE c.parent_id=p_id AND c.category_type=p_type AND c.deleted_at IS NULL
        UNION
        SELECT child.id FROM public.categories child JOIN descendants d ON child.parent_id=d.id WHERE child.category_type=p_type AND child.deleted_at IS NULL
      ) SELECT 1 FROM descendants WHERE id=p_parent_id
    ) THEN RAISE EXCEPTION 'A category cannot be moved below its own descendant'; END IF;
  END IF;

  IF p_type='business_type' THEN
    IF nullif(btrim(p_code),'') IS NULL THEN RAISE EXCEPTION 'Business type code is required'; END IF;
    IF p_id IS NULL THEN
      INSERT INTO public.business_types(code,name,description,icon_name,sort_order,is_active,created_by,updated_by)
      VALUES(upper(btrim(p_code)),btrim(p_name),nullif(btrim(p_description),''),nullif(btrim(p_icon_name),''),p_sort_order,p_is_active,auth.uid(),auth.uid())
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.business_types SET code=upper(btrim(p_code)),name=btrim(p_name),description=nullif(btrim(p_description),''),
        icon_name=nullif(btrim(p_icon_name),''),sort_order=p_sort_order,is_active=p_is_active,updated_by=auth.uid(),updated_at=now()
      WHERE id=p_id AND deleted_at IS NULL RETURNING id INTO v_id;
      IF v_id IS NOT NULL THEN
        UPDATE public.businesses SET business_type=btrim(p_name), updated_at=now()
        WHERE business_type_id=v_id AND deleted_at IS NULL;
      END IF;
    END IF;
  ELSIF p_type='product' THEN
    IF p_id IS NULL THEN
      INSERT INTO public.product_categories(parent_category_id,category_name,slug,description,icon_name,display_order,is_active,category_code,is_featured,seo_title,seo_description,created_by,updated_by)
      VALUES(p_parent_id,btrim(p_name),coalesce(v_slug,lower(replace(btrim(p_name),' ','-'))),nullif(btrim(p_description),''),nullif(btrim(p_icon_name),''),p_sort_order,p_is_active,nullif(upper(btrim(coalesce(p_code,''))),''),p_is_featured,nullif(btrim(p_seo_title),''),nullif(btrim(p_seo_description),''),auth.uid(),auth.uid())
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.product_categories SET parent_category_id=p_parent_id,category_name=btrim(p_name),
        slug=coalesce(v_slug,lower(replace(btrim(p_name),' ','-'))),description=nullif(btrim(p_description),''),
        icon_name=nullif(btrim(p_icon_name),''),display_order=p_sort_order,is_active=p_is_active,
        category_code=nullif(upper(btrim(coalesce(p_code,''))),''),is_featured=p_is_featured,
        seo_title=nullif(btrim(p_seo_title),''),seo_description=nullif(btrim(p_seo_description),''),updated_by=auth.uid(),updated_at=now()
      WHERE id=p_id AND deleted_at IS NULL RETURNING id INTO v_id;
    END IF;
  ELSE
    IF nullif(btrim(p_code),'') IS NULL THEN RAISE EXCEPTION 'Category code is required'; END IF;
    IF p_id IS NULL THEN
      INSERT INTO public.categories(category_type,parent_id,category_code,category_name,slug,description,icon_name,sort_order,is_active,is_featured,is_searchable,seo_title,seo_description,created_by,updated_by)
      VALUES(p_type,p_parent_id,upper(btrim(p_code)),btrim(p_name),v_slug,nullif(btrim(p_description),''),nullif(btrim(p_icon_name),''),p_sort_order,p_is_active,p_is_featured,true,nullif(btrim(p_seo_title),''),nullif(btrim(p_seo_description),''),auth.uid(),auth.uid())
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.categories SET parent_id=p_parent_id,category_code=upper(btrim(p_code)),category_name=btrim(p_name),
        slug=v_slug,description=nullif(btrim(p_description),''),icon_name=nullif(btrim(p_icon_name),''),
        sort_order=p_sort_order,is_active=p_is_active,is_featured=p_is_featured,
        seo_title=nullif(btrim(p_seo_title),''),seo_description=nullif(btrim(p_seo_description),''),
        updated_by=auth.uid(),updated_at=now()
      WHERE id=p_id AND category_type=p_type AND deleted_at IS NULL RETURNING id INTO v_id;
    END IF;
  END IF;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Record not found or could not be saved'; END IF;
  PERFORM public.admin_write_audit_log('TAXONOMY', CASE WHEN p_id IS NULL THEN 'CREATE' ELSE 'UPDATE' END, p_type, v_id, '{}'::jsonb,
    jsonb_build_object('type',p_type,'name',btrim(p_name),'code',nullif(btrim(coalesce(p_code,'')),''),'parent_id',p_parent_id,'active',p_is_active));
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_taxonomy(p_type text, p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE v_usage bigint;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super admin access required' USING errcode = '42501';
  END IF;
  IF p_id IS NULL OR p_type NOT IN ('business','service','offer','product','business_type') THEN
    RAISE EXCEPTION 'Invalid taxonomy selection';
  END IF;

  IF p_type='business_type' THEN
    SELECT count(*) INTO v_usage FROM public.businesses WHERE business_type_id=p_id AND deleted_at IS NULL;
    IF v_usage>0 THEN RAISE EXCEPTION 'This business type is assigned to % businesses. Deactivate it instead.',v_usage; END IF;
    UPDATE public.business_types SET deleted_at=now(),is_active=false,updated_at=now(),updated_by=auth.uid() WHERE id=p_id AND deleted_at IS NULL;
  ELSIF p_type='product' THEN
    IF EXISTS(SELECT 1 FROM public.product_categories WHERE parent_category_id=p_id AND deleted_at IS NULL) THEN
      RAISE EXCEPTION 'Move or delete child categories first';
    END IF;
    SELECT count(*) INTO v_usage FROM public.products WHERE product_category_id=p_id AND deleted_at IS NULL;
    IF v_usage>0 THEN RAISE EXCEPTION 'This category is used by % products. Deactivate it instead.',v_usage; END IF;
    UPDATE public.product_categories SET deleted_at=now(),is_active=false,updated_at=now(),updated_by=auth.uid() WHERE id=p_id AND deleted_at IS NULL;
  ELSE
    IF EXISTS(SELECT 1 FROM public.categories WHERE parent_id=p_id AND category_type=p_type AND deleted_at IS NULL) THEN
      RAISE EXCEPTION 'Move or delete child categories first';
    END IF;
    IF p_type='business' THEN
      SELECT
        (SELECT count(*) FROM public.business_categories WHERE category_id=p_id AND deleted_at IS NULL)
        + (SELECT count(*) FROM public.products WHERE category_id=p_id AND deleted_at IS NULL)
      INTO v_usage;
    ELSIF p_type='service' THEN
      SELECT count(*) INTO v_usage FROM public.services WHERE category_id=p_id AND deleted_at IS NULL;
    ELSE
      SELECT count(*) INTO v_usage FROM public.offers WHERE category_id=p_id AND deleted_at IS NULL;
    END IF;
    IF v_usage>0 THEN RAISE EXCEPTION 'This category is used by % records. Deactivate it instead.',v_usage; END IF;
    UPDATE public.categories SET deleted_at=now(),is_active=false,updated_at=now(),updated_by=auth.uid() WHERE id=p_id AND category_type=p_type AND deleted_at IS NULL;
  END IF;
  PERFORM public.admin_write_audit_log('TAXONOMY','DELETE',p_type,p_id,'{}'::jsonb,jsonb_build_object('type',p_type,'deleted',true));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_taxonomy(text,text,integer,integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_save_taxonomy(text,uuid,uuid,text,text,text,text,text,integer,boolean,boolean,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_taxonomy(text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_taxonomy(text,text,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_taxonomy(text,uuid,uuid,text,text,text,text,text,integer,boolean,boolean,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_taxonomy(text,uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
