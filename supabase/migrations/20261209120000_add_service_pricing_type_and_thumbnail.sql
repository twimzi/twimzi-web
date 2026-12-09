-- Add explicit pricing semantics and an optional service cover image.
-- Existing service prices remain unchanged and are treated as fixed prices.
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS pricing_type text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS thumbnail_url text;

ALTER TABLE public.services
  DROP CONSTRAINT IF EXISTS services_pricing_type_check;

ALTER TABLE public.services
  ADD CONSTRAINT services_pricing_type_check
  CHECK (pricing_type IN (
    'fixed',
    'starting_from',
    'free',
    'price_on_request',
    'negotiable',
    'not_applicable'
  ));
