import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeOrderPhone, orderPhoneInput } from "../lib/order-phone";

test("phone input starts empty and applies the Kyrgyz prefix on first input", () => {
  assert.equal(orderPhoneInput(""), "");
  assert.equal(orderPhoneInput("5"), "+996 5");
  assert.equal(orderPhoneInput("+996 55"), "+996 55");
  assert.equal(orderPhoneInput("0555 123 456"), "+996 555123456");
  assert.equal(orderPhoneInput("996555123456"), "+996 555123456");
  assert.equal(orderPhoneInput("+998 90 123 45 67"), "+998 901234567");
});

test("order phone validation requires a complete number and accepts Uzbek phones for export", () => {
  assert.equal(normalizeOrderPhone("+996 (555) 123-456", "KG"), "+996555123456");
  assert.equal(normalizeOrderPhone("+996555123456", "UZ"), "+996555123456");
  assert.equal(normalizeOrderPhone("+998 90 123 45 67", "UZ"), "+998901234567");
  assert.equal(normalizeOrderPhone("+998 90 123 45 67", "KG"), null);
  assert.equal(normalizeOrderPhone("+996 555", "KG"), null);
  assert.equal(normalizeOrderPhone("+9965551234567", "KG"), null);
  assert.equal(normalizeOrderPhone("+996555123456 ext 42", "KG"), null);
});
