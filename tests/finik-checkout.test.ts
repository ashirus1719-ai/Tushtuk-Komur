import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";

test("Finik production checkout accepts the hosted payment page from its redirect", async (t) => {
  const keys = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const env = {
    FINIK_ENV: "prod",
    FINIK_API_KEY: "test-key",
    FINIK_ACCOUNT_ID: "test-account",
    FINIK_PRIVATE_KEY: keys.privateKey,
    FINIK_CHECKOUT_ORIGIN: undefined,
    VERCEL_PROJECT_PRODUCTION_URL: "example.com",
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  const { finikProvider } = await import("../lib/finik");
  const provider = finikProvider();
  assert.ok(provider);
  const paymentUrl = "https://qr.finik.kg/#example";
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.acquiring.averspay.kg/v1/payment");
    assert.equal(init.redirect, "manual");
    return new Response(null, { status: 302, headers: { location: paymentUrl } });
  });
  assert.equal(await provider.createCheckout({
    paymentId: "00000000-0000-4000-8000-000000000001",
    orderId: "00000000-0000-4000-8000-000000000002",
    currency: "KGS",
    amountMinor: 15000000,
    locale: "ru",
    expiresAt: 2000000000000,
  }), paymentUrl);
  assert.throws(() => provider.checkoutUrl("https://beta.qr.finik.kg/#example"));
});
