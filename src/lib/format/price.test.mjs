import test from "node:test";
import assert from "node:assert/strict";
import { formatMoney } from "./price.mjs";
test("formats the stored amount using its stored ISO currency without currency conversion", () => {
 assert.equal(formatMoney(700, "INR"), "₹700.00");
 assert.equal(formatMoney(7, "USD"), "$7.00");
 assert.equal(formatMoney(7, "GBP"), "£7.00");
});
test("does not fabricate a currency or price for missing or invalid source values", () => {
 assert.equal(formatMoney(700, null), null);
 assert.equal(formatMoney(null, "INR"), null);
 assert.equal(formatMoney(Number.NaN, "INR"), null);
 assert.equal(formatMoney(700, "IN"), null);
});
