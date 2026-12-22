import "server-only";
import { NextResponse } from "next/server";
import { isFinikTimestampValid, verifyFinikWebhook } from "../finik";

export const FINIK_PAYMENT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function readFinikNotification(request: Request, account?: string, environment?: "beta" | "prod") {
  const reject = (error: string, status: number) => ({ response: NextResponse.json({ error }, { status }) });
  if (!account) return reject("paymentsDisabled", 503);

  const signature = request.headers.get("signature");
  const timestamp = request.headers.get("x-api-timestamp");
  const host = request.headers.get("host");
  if (!signature || !timestamp || !host || !isFinikTimestampValid(timestamp)) return reject("invalidRequest", 400);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return reject("invalidRequest", 400);
  const signedHeaders = Object.fromEntries([...request.headers].filter(([key]) => key.startsWith("x-api-")));
  const url = new URL(request.url);
  if (!verifyFinikWebhook({
    signature,
    timestamp,
    host,
    headers: signedHeaders,
    body,
    path: url.pathname,
    queryStringParameters: Object.fromEntries(url.searchParams),
  }, environment)) return reject("invalidSignature", 401);

  const status = typeof body.status === "string" ? body.status.toLowerCase() : "";
  if (status !== "success" && status !== "succeeded") {
    return { response: NextResponse.json({ success: true, ignored: true }) };
  }
  const paymentId: unknown = body.fields?.paymentId;
  const transactionId: unknown = body.transactionId;
  if (typeof paymentId !== "string" || !FINIK_PAYMENT_UUID.test(paymentId) ||
      typeof transactionId !== "string" || transactionId.length < 1 || transactionId.length > 200) {
    return reject("missingPaymentData", 400);
  }
  if (body.data?.accountId !== undefined && body.data.accountId !== account) return reject("invalidAccount", 400);
  return { paymentId, transactionId, amount: (body.amount ?? body.fields?.amount) as unknown };
}
