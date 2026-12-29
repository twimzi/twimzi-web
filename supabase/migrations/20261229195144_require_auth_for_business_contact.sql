-- Keep published contact fields private to authenticated visitors.
REVOKE EXECUTE ON FUNCTION public.get_public_business_contact(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_public_business_contact(uuid) TO authenticated, service_role;
