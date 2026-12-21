import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCheckoutUrl } from "../lib/payments/provider";

test("checkout links stay on the provider's configured HTTPS origin", () => {
  const origin = "https://bank.example";
  assert.equal(validateCheckoutUrl(`${origin}/checkout/session`, origin), `${origin}/checkout/session`);
  for (const url of [
    "http://bank.example/checkout/session",
    "https://bank.example.other.example/session",
    "https://name:password@bank.example/session",
    "https://bank.example:8443/session",
    "/checkout/session",
  ]) {
    assert.throws(() => validateCheckoutUrl(url, origin));
  }
});
