-- Restore column-scoped anonymous analytics ingestion.
-- The public INSERT policy still validates event names, platform, device type and metadata.
-- Do not allow anonymous clients to supply created_at or unrelated columns.
REVOKE INSERT ON TABLE public.analytics_events FROM anon;
GRANT USAGE ON SCHEMA public TO anon;
GRANT INSERT (event_name, platform, device_type, profile_id, metadata)
  ON TABLE public.analytics_events TO anon;
