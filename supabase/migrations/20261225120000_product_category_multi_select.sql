-- Product taxonomy metadata from the approved CSV catalogue.
ALTER TABLE public.product_categories
  ADD COLUMN IF NOT EXISTS keywords text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS example_products text,
  ADD COLUMN IF NOT EXISTS buyer_type text,
  ADD COLUMN IF NOT EXISTS typical_sellers text;

-- Allow each product to belong to multiple product categories.
-- Keep products.product_category_id as the backward-compatible primary category.
CREATE TABLE IF NOT EXISTS public.product_category_assignments (
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.product_categories(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, category_id)
);

CREATE INDEX IF NOT EXISTS product_category_assignments_category_id_idx
  ON public.product_category_assignments(category_id);

ALTER TABLE public.product_category_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view product category assignments" ON public.product_category_assignments;
CREATE POLICY "Owners can view product category assignments"
  ON public.product_category_assignments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.businesses b ON b.id = p.business_id
      WHERE p.id = product_category_assignments.product_id
        AND b.owner_profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Owners can add product category assignments" ON public.product_category_assignments;
CREATE POLICY "Owners can add product category assignments"
  ON public.product_category_assignments FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.businesses b ON b.id = p.business_id
      WHERE p.id = product_category_assignments.product_id
        AND b.owner_profile_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Owners can remove product category assignments" ON public.product_category_assignments;
CREATE POLICY "Owners can remove product category assignments"
  ON public.product_category_assignments FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.businesses b ON b.id = p.business_id
      WHERE p.id = product_category_assignments.product_id
        AND b.owner_profile_id = (SELECT auth.uid())
    )
  );

GRANT SELECT, INSERT, DELETE ON public.product_category_assignments TO authenticated;

-- Backfill existing single-category products without changing their current primary category.
INSERT INTO public.product_category_assignments (product_id, category_id)
SELECT id, product_category_id
FROM public.products
WHERE product_category_id IS NOT NULL
ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
