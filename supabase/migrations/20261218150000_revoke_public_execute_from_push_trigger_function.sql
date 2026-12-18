-- Trigger-only function: callers must not be able to invoke it through the Data API.
-- PostgreSQL trigger execution does not require callers to hold EXECUTE on the trigger function.
REVOKE EXECUTE ON FUNCTION public.enqueue_notification_for_push() FROM PUBLIC, anon, authenticated;
