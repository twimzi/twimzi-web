-- The website and Flutter application do not use this RPC.
-- Keep execution limited to trusted server-side service_role callers.
REVOKE EXECUTE ON FUNCTION public.get_active_offers(uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_active_offers(uuid)
  TO service_role;
