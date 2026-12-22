import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { finikAmountMinor } from "../lib/payments/test-amount";

test("Finik test amounts preserve hundredths without accepting invalid values", () => {
  assert.equal(finikAmountMinor("0.01"), 1);
  assert.equal(finikAmountMinor("1500,50"), 150050);
  assert.equal(finikAmountMinor(19.99), 1999);
  assert.equal(finikAmountMinor("0"), null);
  assert.equal(finikAmountMinor("1.001"), null);
  assert.equal(finikAmountMinor("21474836.48"), null);
});

test("admin Finik checkout requires separate credentials and uses the Beta gateway", async (t) => {
  const keys = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const settings = {
    FINIK_ENV: "prod",
    FINIK_API_KEY: "live-test-fixture",
    FINIK_ACCOUNT_ID: "live-account-fixture",
    FINIK_PRIVATE_KEY: keys.privateKey,
    FINIK_TEST_API_KEY: undefined,
    FINIK_TEST_ACCOUNT_ID: undefined,
    FINIK_TEST_PRIVATE_KEY: undefined,
    VERCEL_PROJECT_PRODUCTION_URL: "example.com",
  };
  const previous = Object.entries(settings).map(([key]) => [key, process.env[key]] as const);
  t.after(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  for (const [key, value] of Object.entries(settings)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  const { finikTestProvider } = await import("../lib/finik");
  assert.equal(finikTestProvider(), null);
  process.env.FINIK_TEST_API_KEY = "sandbox-key";
  process.env.FINIK_TEST_ACCOUNT_ID = "sandbox-account";
  process.env.FINIK_TEST_PRIVATE_KEY = keys.privateKey;
  const provider = finikTestProvider();
  assert.ok(provider);

  const url = "https://beta.qr.finik.kg/#checkout-test";
  t.mock.method(globalThis, "fetch", async (endpoint: string, init: RequestInit) => {
    const payload = JSON.parse(String(init.body));
    assert.equal(endpoint, "https://beta.api.acquiring.averspay.kg/v1/payment");
    assert.equal(new Headers(init.headers).get("x-api-key"), "sandbox-key");
    assert.equal(payload.Data.accountId, "sandbox-account");
    assert.equal(payload.Data.webhookUrl, "https://example.com/api/finik/test-webhook");
    assert.equal(payload.Amount, 10.25);
    assert.match(payload.RedirectUrl, /^https:\/\/example\.com\/admin\/payment-tests\?payment=/);
    return new Response(null, { status: 302, headers: { location: url } });
  });
  assert.equal(await provider.createCheckout({
    orderId: "test-order", paymentId: "00000000-0000-4000-8000-000000000001",
    currency: "KGS", amountMinor: 1025, locale: "ru", expiresAt: 2000000000000,
  }), url);
  assert.throws(() => provider.checkoutUrl("https://qr.finik.kg/#live-checkout"));
});
