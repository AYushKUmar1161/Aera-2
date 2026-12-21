import { syncPaymentLink } from "@/lib/data";
import { verifyWebhook } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

// POST /api/razorpay/webhook: Razorpay tells us a payment link was paid.
// Set it up in Razorpay: Settings → Webhooks → this address, event "payment_link.paid",
// and the same secret as RAZORPAY_WEBHOOK_SECRET in .env.local. Off (404) until that secret is set.
export async function POST(request: Request) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) return new Response("Not found", { status: 404 });
  const raw = await request.text();
  if (raw.length > 200_000) return new Response("Too large", { status: 413 });
  if (!verifyWebhook(raw, request.headers.get("x-razorpay-signature"))) return new Response("Bad signature", { status: 401 });
  try {
    const body = JSON.parse(raw) as {
      event?: string;
      payload?: { payment_link?: { entity?: { id?: string; status?: string; amount_paid?: number; notes?: Record<string, string> } } };
    };
    const link = body.payload?.payment_link?.entity;
    const bookingId = link?.notes?.bookingId;
    if (body.event?.startsWith("payment_link.") && link?.id && bookingId) {
      await syncPaymentLink(bookingId, link.id, link.status ?? "", link.amount_paid ?? 0);
    }
    return Response.json({ ok: true });
  } catch (err) {
    // Unknown booking or link: acknowledge so Razorpay doesn't retry forever, and log it.
    console.error("Razorpay webhook:", err instanceof Error ? err.message : err);
    return Response.json({ ok: true });
  }
}
