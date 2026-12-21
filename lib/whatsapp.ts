// Pre-written WhatsApp texts. Opening a wa.me link only fills in the message: the owner still presses Send.
import type { Booking, MessageTemplates, TemplateKey } from "./types";

const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (d: string) => `${Number(d.slice(8))} ${SHORT[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export type MessageContext = {
  propertyName: string;
  mapLink: string;
  business: string;
  phone: string;
  reviewLink: string;
};

export function fillTemplate(template: string, b: Booking, ctx: MessageContext): string {
  const vars: Record<string, string> = {
    name: b.guestName.split(" ")[0] || b.guestName,
    fullName: b.guestName,
    property: ctx.propertyName,
    checkIn: day(b.checkIn),
    checkOut: day(b.checkOut),
    nights: `${b.nights} night${b.nights === 1 ? "" : "s"}`,
    guests: String(b.guests),
    amount: rupees(b.amount),
    paid: rupees(b.amountPaid),
    due: rupees(Math.max(0, b.amount - b.amountPaid)),
    mapLink: ctx.mapLink,
    business: ctx.business,
    phone: ctx.phone,
    reviewLink: ctx.reviewLink,
  };
  return template.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

/** A wa.me link for an Indian or international number; null when the number is unusable. */
export function whatsappLink(phone: string, text: string): string | null {
  let digits = (phone || "").replace(/\D/g, "");
  if (digits.length === 10) digits = "91" + digits;
  if (digits.length === 11 && digits.startsWith("0")) digits = "91" + digits.slice(1);
  if (digits.length < 11 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** Which message makes sense for this booking right now. */
export function suggestedTemplates(b: Booking, today: string): TemplateKey[] {
  const keys: TemplateKey[] = [];
  if (b.status === "checked_out") keys.push("thanks");
  else {
    if (b.checkIn > today) keys.push("confirmation", "directions", "reminder");
    if (b.status === "checked_in" || b.checkIn === today) keys.push("directions");
  }
  if (b.amount > b.amountPaid && b.status !== "cancelled") keys.push("payment");
  if (b.status !== "checked_out") keys.push("thanks");
  return [...new Set(keys)];
}

export const TEMPLATE_VARIABLES = "{name} {fullName} {property} {checkIn} {checkOut} {nights} {guests} {amount} {paid} {due} {mapLink} {business} {phone} {reviewLink}";

export type { MessageTemplates };
