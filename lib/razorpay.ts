import { createHmac, timingSafeEqual } from "crypto";

// Razorpay payment links. Off until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are in .env.local.
// Use test-mode keys (rzp_test_...) first: no real money moves in test mode.
// API: https://razorpay.com/docs/api/payments/payment-links/

export function razorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function razorpayTestMode(): boolean {
  return (process.env.RAZORPAY_KEY_ID ?? "").startsWith("rzp_test_");
}

type LinkEntity = { id: string; short_url: string; status: string; amount: number; amount_paid: number; reference_id?: string; notes?: Record<string, string> };

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!razorpayConfigured()) throw new Error("Razorpay is not set up: add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env.local and restart.");
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: { authorization: `Basic ${auth}`, "content-type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: { description?: string } } & T;
  if (!res.ok) throw new Error(`Razorpay: ${body.error?.description ?? `HTTP ${res.status}`}`);
  return body;
}

/** Create a payment link. Razorpay itself sends nothing (we share it on WhatsApp ourselves). */
export async function createPaymentLink(input: { amount: number; bookingId: string; description: string; name: string; phone: string; email: string }): Promise<LinkEntity> {
  const contact = input.phone.replace(/[^\d+]/g, "");
  return call<LinkEntity>("/payment_links", {
    method: "POST",
    body: JSON.stringify({
      amount: Math.round(input.amount * 100), // paise
      currency: "INR",
      accept_partial: false,
      description: input.description.slice(0, 2048),
      customer: { name: input.name.slice(0, 100), ...(contact ? { contact } : {}), ...(input.email ? { email: input.email } : {}) },
      notify: { sms: false, email: false },
      reminder_enable: false,
      reference_id: `${input.bookingId}-${Date.now()}`.slice(0, 40),
      notes: { bookingId: input.bookingId },
    }),
  });
}

export async function fetchPaymentLink(id: string): Promise<LinkEntity> {
  if (!/^plink_[A-Za-z0-9]+$/.test(id)) throw new Error("Unknown payment link.");
  return call<LinkEntity>(`/payment_links/${id}`);
}

/** Check the X-Razorpay-Signature header of a webhook (HMAC-SHA256 of the raw body). */
export function verifyWebhook(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const got = Buffer.from(signature);
  return expected.length === got.length && timingSafeEqual(expected, got);
}
