// Contact details and link helpers shared by the public site.

export const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP || "918544337974").replace(/\D/g, "");
export const CONTACT_EMAIL = "aeraliving.llp@gmail.com";
export const INSTAGRAM_URL = "https://www.instagram.com/aeraliving.in/";

/** "+91 85443 37974" style display of the WhatsApp number. */
export function displayPhone(): string {
  const n = WHATSAPP_NUMBER;
  if (n.length === 12 && n.startsWith("91")) return `+91 ${n.slice(2, 7)} ${n.slice(7)}`;
  return `+${n}`;
}

/** A wa.me link, optionally with a prefilled message. */
export function whatsappLink(text?: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** A mailto link with optional subject and body. */
export function mailtoLink(subject?: string, body?: string): string {
  const params: string[] = [];
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}${params.length ? `?${params.join("&")}` : ""}`;
}

export const DEFAULT_WHATSAPP_TEXT = "Hi AeraLiving, I would like to know more about your stays.";

/** Rupees, Indian grouping: 12345 -> "₹12,345". */
export function rupees(value: number): string {
  return "₹" + Math.round(Number(value) || 0).toLocaleString("en-IN");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-10" or an ISO timestamp -> "10 Jan 2027". */
export function prettyDate(value: string): string {
  let date = value || "";
  if (date.length > 10 && !Number.isNaN(Date.parse(date))) {
    // Timestamps are shown as the calendar day in India.
    date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(date));
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!m) return value;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}
