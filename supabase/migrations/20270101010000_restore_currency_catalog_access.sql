-- Keep the business dashboard currency selector available to public and signed-in users.
-- Currency rows are reference data; only active currencies are readable.

GRANT SELECT ON TABLE public.currencies TO anon, authenticated;

DROP POLICY IF EXISTS "Currencies are readable when active" ON public.currencies;
CREATE POLICY "Currencies are readable when active"
ON public.currencies
FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- The production table was empty, leaving product/service price forms without options.
INSERT INTO public.currencies (code, name, symbol, is_default, is_active)
VALUES
  ('INR', 'Indian Rupee', '₹', true, true),
  ('USD', 'US Dollar', '$', false, true),
  ('EUR', 'Euro', '€', false, true),
  ('GBP', 'British Pound', '£', false, true),
  ('CAD', 'Canadian Dollar', 'CA$', false, true),
  ('AUD', 'Australian Dollar', 'A$', false, true),
  ('NZD', 'New Zealand Dollar', 'NZ$', false, true),
  ('SGD', 'Singapore Dollar', 'S$', false, true),
  ('AED', 'UAE Dirham', 'د.إ', false, true),
  ('SAR', 'Saudi Riyal', 'ر.س', false, true),
  ('JPY', 'Japanese Yen', '¥', false, true),
  ('CNY', 'Chinese Yuan', '元', false, true),
  ('HKD', 'Hong Kong Dollar', 'HK$', false, true),
  ('CHF', 'Swiss Franc', 'CHF', false, true),
  ('SEK', 'Swedish Krona', 'kr', false, true),
  ('NOK', 'Norwegian Krone', 'kr', false, true),
  ('DKK', 'Danish Krone', 'kr', false, true),
  ('ZAR', 'South African Rand', 'R', false, true),
  ('BRL', 'Brazilian Real', 'R$', false, true),
  ('MXN', 'Mexican Peso', 'MX$', false, true),
  ('TRY', 'Turkish Lira', '₺', false, true),
  ('THB', 'Thai Baht', '฿', false, true),
  ('MYR', 'Malaysian Ringgit', 'RM', false, true),
  ('IDR', 'Indonesian Rupiah', 'Rp', false, true),
  ('PHP', 'Philippine Peso', '₱', false, true),
  ('KRW', 'South Korean Won', '₩', false, true),
  ('PKR', 'Pakistani Rupee', '₨', false, true),
  ('BDT', 'Bangladeshi Taka', '৳', false, true)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    symbol = EXCLUDED.symbol,
    is_active = true;
