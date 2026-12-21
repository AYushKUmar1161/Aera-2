// Sending email (Resend) and WhatsApp (Meta WhatsApp Cloud API). Both are off until their keys
// are in .env.local; nothing is ever sent without them.
//   Email:    RESEND_API_KEY, MAIL_FROM ("AeraLiving <stay@yourdomain.in>", a domain verified in Resend)
//   WhatsApp: WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, optional WHATSAPP_TEMPLATE_LANG (default "en")
// WhatsApp only allows business-started messages through templates approved by Meta. Create three
// "Utility" templates named aera_confirmation, aera_reminder and aera_thanks, each with the body
// placeholders {{1}} guest first name, {{2}} property, {{3}} check-in date, {{4}} check-out date.

export type Channel = "email" | "whatsapp";

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
export const whatsappConfigured = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

export async function sendEmail(to: string, subject: string, text: string): Promise<string> {
  if (!emailConfigured()) throw new Error("Email is not set up.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) throw new Error(`Email: ${body.message ?? `HTTP ${res.status}`}`);
  return body.id ?? "";
}

/** Indian 10-digit numbers get +91; returns digits only, or null when unusable. */
export function waNumber(phone: string): string | null {
  let d = (phone || "").replace(/\D/g, "");
  if (d.length === 10) d = "91" + d;
  if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  return d.length >= 11 && d.length <= 15 ? d : null;
}

export async function sendWhatsAppTemplate(phone: string, template: string, params: string[]): Promise<string> {
  if (!whatsappConfigured()) throw new Error("WhatsApp is not set up.");
  const to = waNumber(phone);
  if (!to) throw new Error("No usable phone number.");
  const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.WHATSAPP_PHONE_ID!)}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: template,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
        components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: text.slice(0, 200) })) }],
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
  if (!res.ok) throw new Error(`WhatsApp: ${body.error?.message ?? `HTTP ${res.status}`}`);
  return body.messages?.[0]?.id ?? "";
}
