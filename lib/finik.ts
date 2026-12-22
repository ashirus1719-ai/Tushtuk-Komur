import { createSign, createVerify } from "node:crypto";
import { orderPath } from "./i18n";
import { validateCheckoutUrl, type CheckoutProvider, type CheckoutRequest } from "./payments/provider";

const PRODUCTION_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuF/PUmhMPPidcMxhZBPb
BSGJoSphmCI+h6ru8fG8guAlcPMVlhs+ThTjw2LHABvciwtpj51ebJ4EqhlySPyT
hqSfXI6Jp5dPGJNDguxfocohaz98wvT+WAF86DEglZ8dEsfoumojFUy5sTOBdHEu
g94B4BbrJvjmBa1YIx9Azse4HFlWhzZoYPgyQpArhokeHOHIN2QFzJqeriANO+wV
aUMta2AhRVZHbfyJ36XPhGO6A5FYQWgjzkI65cxZs5LaNFmRx6pjnhjIeVKKgF99
4OoYCzhuR9QmWkPl7tL4Kd68qa/xHLz0Psnuhm0CStWOYUu3J7ZpzRK8GoEXRcr8
tQIDAQAB
-----END PUBLIC KEY-----`;

const BETA_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwlrlKz/8gLWd1ARWGA/8
o3a3Qy8G+hPifyqiPosiTY6nCHovANMIJXk6DH4qAqqZeLu8pLGxudkPbv8dSyG7
F9PZEAryMPzjoB/9P/F6g0W46K/FHDtwTM3YIVvstbEbL19m8yddv/xCT9JPPJTb
LsSTVZq5zCqvKzpupwlGS3Q3oPyLAYe+ZUn4Bx2J1WQrBu3b08fNaR3E8pAkCK27
JqFnP0eFfa817VCtyVKcFHb5ij/D0eUP519Qr/pgn+gsoG63W4pPHN/pKwQUUiAy
uLSHqL5S2yu1dffyMcMVi9E/Q2HCTcez5OvOllgOtkNYHSv9pnrMRuws3u87+hNT
ZwIDAQAB
-----END PUBLIC KEY-----`;

const environment = process.env.FINIK_ENV?.trim();
type FinikEnvironment = "prod" | "beta";
export const finikPaymentProviderId = environment === "prod" ? "finik-prod" : "finik-beta";
export const FINIK_TEST_PATH = "/admin/payment-tests";
const FINIK_ENVIRONMENTS = {
  prod: { apiHost: "api.acquiring.averspay.kg", checkoutOrigin: "https://qr.finik.kg" },
  beta: { apiHost: "beta.api.acquiring.averspay.kg", checkoutOrigin: "https://beta.qr.finik.kg" },
} as const;

type RequestData = {
  httpMethod: string;
  path: string;
  headers: Record<string, string>;
  queryStringParameters?: Record<string, string> | null;
  body?: Record<string, unknown> | string | null;
};

function canonicalize(data: RequestData) {
  const host = data.headers.Host;
  if (!host) throw new Error("Missing host for Finik signature");
  const headers = Object.keys(data.headers)
    .filter((key) => key.toLowerCase().startsWith("x-api-"))
    .sort()
    .map((key) => `${key.toLowerCase()}:${data.headers[key]}`);
  const query = Object.entries(data.queryStringParameters ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${encodeURI(decodeURI(key))}=${encodeURI(decodeURI(value))}`)
    .join("&");
  let body = "";
  if (data.body && typeof data.body === "object") {
    body = JSON.stringify(Object.fromEntries(Object.entries(data.body).sort(([a], [b]) => a.localeCompare(b))));
  } else if (typeof data.body === "string") {
    body = data.body;
  }
  return [data.httpMethod.toLowerCase(), decodeURI(data.path), [`host:${host}`, ...headers].join("&"), ...(query ? [query] : []), body].join("\n");
}

function publicAppUrl() {
  const productionDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const configuredUrl = productionDomain
    ? `https://${productionDomain}`
    : process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL;
  if (!configuredUrl) throw new Error("The public application URL is not configured");
  const url = new URL(configuredUrl);
  if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("The public application URL must use HTTPS");
  if (process.env.VERCEL_ENV === "production" && url.hostname === "localhost") throw new Error("A public production application URL is not configured");
  return url.origin;
}

export function finikProvider(): CheckoutProvider | null {
  if (environment !== "prod" && environment !== "beta") return null;
  return makeFinikProvider({
    environment,
    apiKey: process.env.FINIK_API_KEY,
    accountId: process.env.FINIK_ACCOUNT_ID,
    privateKey: process.env.FINIK_PRIVATE_KEY,
    checkoutOrigin: process.env.FINIK_CHECKOUT_ORIGIN,
    returnPath: (input) => `${orderPath(input.locale, input.orderId)}?payment=return`,
    webhookPath: "/api/finik/webhook",
  });
}

export function finikTestProvider(): CheckoutProvider | null {
  if (environment !== "prod" || process.env.PAYMENT_PROVIDER !== "finik" ||
      process.env.PAYMENTS_ENABLED !== "true") return null;
  return makeFinikProvider({
    environment,
    apiKey: process.env.FINIK_API_KEY,
    accountId: process.env.FINIK_ACCOUNT_ID,
    privateKey: process.env.FINIK_PRIVATE_KEY,
    checkoutOrigin: process.env.FINIK_CHECKOUT_ORIGIN,
    returnPath: (input) => `${FINIK_TEST_PATH}?payment=${input.paymentId}`,
    webhookPath: "/api/finik/test-webhook",
    description: "Контрольный платёж «Түштүк көмүр»",
  });
}

type FinikSettings = {
  environment: FinikEnvironment;
  apiKey?: string;
  accountId?: string;
  privateKey?: string;
  checkoutOrigin?: string;
  returnPath: (input: CheckoutRequest) => string;
  webhookPath: string;
  description?: string;
};

function makeFinikProvider(settings: FinikSettings): CheckoutProvider | null {
  const apiKey = settings.apiKey?.trim();
  const accountId = settings.accountId?.trim();
  const privateKey = settings.privateKey?.replace(/\\n/g, "\n").trim();
  if (!apiKey || !accountId || !privateKey) return null;
  const endpoint = FINIK_ENVIRONMENTS[settings.environment];
  let origin: string;
  let baseUrl: string;
  try {
    origin = new URL(settings.checkoutOrigin ?? endpoint.checkoutOrigin).origin;
    validateCheckoutUrl(origin, origin);
    baseUrl = publicAppUrl();
  } catch {
    return null;
  }
  const checkoutUrl = (value: string) => validateCheckoutUrl(value, origin);
  return {
    id: `finik-${settings.environment}`,
    currencies: ["KGS"],
    checkoutUrl,
    createCheckout: async (input) => checkoutUrl(await createFinikPayment(input, {
      apiHost: endpoint.apiHost,
      apiKey,
      accountId,
      privateKey,
      returnUrl: baseUrl + settings.returnPath(input),
      webhookUrl: baseUrl + settings.webhookPath,
      description: settings.description,
    })),
  };
}

async function createFinikPayment(input: CheckoutRequest, config: {
  apiHost: string; apiKey: string; accountId: string; privateKey: string; returnUrl: string; webhookUrl: string;
  description?: string;
}) {
  const { apiHost, apiKey, accountId, privateKey, returnUrl, webhookUrl } = config;
  if (input.currency !== "KGS" || !Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new Error("Invalid Finik currency or payment amount");
  }

  const timestamp = Date.now().toString();
  const path = "/v1/payment";
  const body = {
    Amount: input.amountMinor / 100,
    CardType: "FINIK_QR",
    Currency: "KGS",
    PaymentId: input.paymentId,
    RedirectUrl: returnUrl,
    Lang: input.locale,
    Data: {
      accountId,
      name_en: "Tushtuk Komur",
      description: config.description ?? (input.locale === "ky" ? "Түштүк көмүр буйрутмасын төлөө" : "Оплата заказа «Түштүк көмүр»"),
      webhookUrl,
      endDate: input.expiresAt,
    },
  };
  const signedData: RequestData = {
    httpMethod: "POST",
    path,
    headers: { Host: apiHost, "x-api-key": apiKey, "x-api-timestamp": timestamp },
    body,
  };
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-api-key": apiKey,
    "x-api-timestamp": timestamp,
  };
  const signer = createSign("SHA256");
  signer.update(canonicalize(signedData));
  headers.signature = signer.sign(privateKey, "base64");

  const response = await fetch(`https://${apiHost}${path}`, { method: "POST", headers, body: JSON.stringify(body), redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const location = response.headers.get("location");
  if (response.status === 302 && location) {
    return location;
  }
  if (response.ok && response.status !== 204) {
    const result: unknown = await response.json().catch(() => null);
    if (result && typeof result === "object") {
      const value = result as { paymentUrl?: unknown; url?: unknown };
      const candidate = typeof value.paymentUrl === "string" ? value.paymentUrl : value.url;
      if (typeof candidate === "string") return candidate;
    }
  }
  throw new Error(`Finik payment request failed (${response.status})`);
}

export function isFinikTimestampValid(timestamp: string) {
  return /^\d{13}$/.test(timestamp) && Math.abs(Date.now() - Number(timestamp)) <= 5 * 60 * 1000;
}

export function verifyFinikWebhook(input: {
  signature: string;
  timestamp: string;
  host: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  path: string;
  queryStringParameters?: Record<string, string>;
}, targetEnvironment = environment) {
  const requestData: RequestData = {
    httpMethod: "POST",
    path: input.path,
    headers: { Host: input.host, ...input.headers, "x-api-timestamp": input.timestamp },
    queryStringParameters: input.queryStringParameters,
    body: input.body,
  };
  const verifier = createVerify("SHA256");
  verifier.update(canonicalize(requestData));
  return verifier.verify(targetEnvironment === "prod" ? PRODUCTION_PUBLIC_KEY : BETA_PUBLIC_KEY, input.signature, "base64");
}
