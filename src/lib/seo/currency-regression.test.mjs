import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function read(path) {
  return readFileSync(path, "utf8");
}

test("public product and service prices use stored ISO currencies, never an assumed INR", () => {
  const routes = [
    "src/app/products/page.tsx",
    "src/app/products/[slug]/page.tsx",
    "src/app/products/prices/page.tsx",
    "src/app/services/page.tsx",
    "src/app/services/[slug]/page.tsx",
  ];
  for (const path of routes) {
    const source = read(path);
    assert.ok(!source.includes('"INR"'), path + " still assumes INR");
    assert.ok(!source.includes("₹"), path + " still hardcodes the rupee symbol");
    assert.ok(source.includes("currency_code"), path + " does not consume the stored currency code");
  }
});

test("public product and service detail pages only publish price offers with a confirmed currency", () => {
  const product = read("src/app/products/[slug]/page.tsx");
  const service = read("src/app/services/[slug]/page.tsx");
  assert.ok(product.includes("Boolean(product.currency_code)"));
  assert.ok(product.includes("priceCurrency: product.currency_code"));
  assert.ok(service.includes("Boolean(service.currency_code)"));
  assert.ok(service.includes("priceCurrency: service.currency_code"));
});

test("price comparison requires one currency and never aggregates across currencies", () => {
  const page = read("src/app/products/prices/page.tsx");
  assert.ok(page.includes("priceFilterRequiresCurrency = (min !== null || max !== null) && !selectedCurrency"));
  assert.ok(page.includes("Select a currency before applying minimum or maximum price filters"));
  assert.ok(page.includes("currencyOrder"));
  assert.ok(page.includes("get_public_products_with_currency"));
});

test("business owners must explicitly select currency for product and fixed-price service records", () => {
  const products = read("src/app/businesses/dashboard/products/page.tsx");
  const services = read("src/app/businesses/dashboard/services/page.tsx");
  assert.ok(products.includes('from("currencies")'));
  assert.ok(products.includes("currency_id: form.currency_id"));
  assert.ok(products.includes("Select the currency used for all product prices."));
  assert.ok(services.includes('from("currencies")'));
  assert.ok(services.includes('["fixed", "starting_from"].includes(form.pricing_type) ? form.currency_id : null'));
  assert.ok(services.includes("Select the currency for this service price."));
});

test("currency RPCs join the actual stored currency and do not backfill legacy values", () => {
  const migration = read("supabase/migrations/20261229220000_public_prices_use_stored_currency.sql");
  assert.ok(migration.includes("source.currency_id"));
  assert.ok(migration.includes("LEFT JOIN public.currencies c"));
  assert.ok(migration.includes("c.code::text"));
  assert.ok(!migration.includes("UPDATE public.products"));
  assert.ok(!migration.includes("UPDATE public.services"));
});


test("all public price surfaces share one ISO-currency formatter", () => {
  const routes = ["src/app/products/page.tsx", "src/app/products/[slug]/page.tsx", "src/app/services/page.tsx", "src/app/services/[slug]/page.tsx", "src/app/explore/page.tsx"];
  for (const route of routes) assert.ok(read(route).includes('@/lib/format/price.mjs'), route + " bypasses the shared formatter");
  const formatter = read("src/lib/format/price.mjs");
  assert.ok(formatter.includes("currency: code"));
  assert.ok(!formatter.includes('"INR"'));
});


test("public pages never display a structured amount without a known currency", () => {
  for (const route of ["src/app/products/page.tsx", "src/app/products/[slug]/page.tsx", "src/app/services/page.tsx", "src/app/services/[slug]/page.tsx"]) {
    const source = read(route);
    assert.ok(source.includes("Contact for price"), route + " must fail closed when currency is missing");
    assert.ok(!source.includes("Currency not set"), route + " must not expose an internal data warning");
  }
  const explore = read("src/app/explore/page.tsx");
  assert.ok(explore.includes("return formatMoney(value, currencyCode);"));
});
