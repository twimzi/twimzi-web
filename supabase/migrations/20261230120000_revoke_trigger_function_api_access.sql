-- Remove direct API execution from trigger-only SECURITY DEFINER functions.
-- PostgreSQL triggers continue to invoke these functions; callers cannot invoke
-- trigger-returning functions through the public PostgREST RPC surface.
DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prorettype = 'pg_catalog.trigger'::regtype
      AND p.prosecdef
  LOOP
    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated',
      fn.signature
    );
  END LOOP;
END
$$;

-- Category inference is an internal helper used by business-category
-- assignment. It does not need to be callable by browser roles.
REVOKE EXECUTE ON FUNCTION public.infer_business_category_id(text, text, text, text[])
  FROM PUBLIC, anon, authenticated;

-- Keep this migration idempotent: REVOKE is safe when privileges are already absent.
