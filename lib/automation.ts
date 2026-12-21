import { db, COL } from "./db";
import { getBusiness, getTemplates, listBookings, logActivity, propertyName, UserError } from "./data";
import { addDays, today } from "./dates";
import { emailConfigured, sendEmail, sendWhatsAppTemplate, whatsappConfigured, type Channel } from "./messaging";
import { fillTemplate } from "./whatsapp";
import { PROPERTY_DATA } from "@/content/siteContent";
import type { Booking } from "./types";

export type AutoKind = "confirmation" | "reminder" | "thanks";

export const AUTO_KINDS: { key: AutoKind; label: string; when: string }[] = [
  { key: "confirmation", label: "Booking confirmed", when: "once a new booking is confirmed" },
  { key: "reminder", label: "Day-before reminder", when: "the day before check-in" },
  { key: "thanks", label: "Thank you and review", when: "the day of check-out or the day after" },
];

const SUBJECT: Record<AutoKind, string> = {
  confirmation: "Your stay is confirmed",
  reminder: "See you tomorrow",
  thanks: "Thank you for staying with us",
};

export type AutomationSettings = { enabled: boolean; enabledAt: string; kinds: Record<AutoKind, boolean> };

export type MessageLog = {
  id: string;
  bookingId: string;
  guestName: string;
  kind: AutoKind;
  channel: Channel;
  to: string;
  status: "sending" | "sent" | "failed";
  error?: string;
  at: string;
};

const DEFAULTS: AutomationSettings = { enabled: false, enabledAt: "", kinds: { confirmation: true, reminder: true, thanks: true } };

export async function getAutomation(): Promise<AutomationSettings> {
  const snap = await db().collection(COL.settings).doc("automation").get();
  const s = (snap.data() as Partial<AutomationSettings> | undefined) ?? {};
  return { ...DEFAULTS, ...s, kinds: { ...DEFAULTS.kinds, ...(s.kinds ?? {}) } };
}

export async function saveAutomation(input: { enabled: boolean; kinds: Partial<Record<AutoKind, boolean>> }): Promise<void> {
  const prev = await getAutomation();
  const enabled = Boolean(input.enabled);
  if (enabled && !emailConfigured() && !whatsappConfigured()) throw new UserError("Add email (Resend) or WhatsApp keys to .env.local first, then restart.");
  const kinds = { ...prev.kinds };
  for (const k of AUTO_KINDS) if (typeof input.kinds[k.key] === "boolean") kinds[k.key] = Boolean(input.kinds[k.key]);
  // Only stays booked or ending after switching on get messages, so turning it on never sends a backlog.
  const enabledAt = enabled && !prev.enabled ? new Date().toISOString() : prev.enabledAt;
  await db().collection(COL.settings).doc("automation").set({ enabled, enabledAt, kinds });
  await logActivity("settings", enabled ? "Automatic messages on" : "Automatic messages off", AUTO_KINDS.filter((k) => kinds[k.key]).map((k) => k.label).join(", "));
}

export async function listMessages(limit = 100): Promise<MessageLog[]> {
  const snap = await db().collection(COL.messages).orderBy("at", "desc").limit(limit).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MessageLog);
}

function dueKinds(b: Booking, s: AutomationSettings, t: string): AutoKind[] {
  const out: AutoKind[] = [];
  if (b.status === "cancelled") return out;
  if (s.kinds.confirmation && (b.status === "confirmed" || b.status === "checked_in") && b.checkIn >= t && b.createdAt >= s.enabledAt) out.push("confirmation");
  if (s.kinds.reminder && b.status === "confirmed" && b.checkIn === addDays(t, 1)) out.push("reminder");
  if (s.kinds.thanks && b.status === "checked_out" && (b.checkOut === t || b.checkOut === addDays(t, -1)) && b.checkOut >= s.enabledAt.slice(0, 10)) out.push("thanks");
  return out;
}

let running: Promise<{ sent: number; failed: number }> | null = null;
let lastRun = 0;

/** Send every automatic message that is due and not sent yet. Safe to call often: each message is sent once. */
export function runAutomaticMessages(opts: { force?: boolean } = {}): Promise<{ sent: number; failed: number }> {
  if (running) return running;
  if (!opts.force && Date.now() - lastRun < 15 * 60_000) return Promise.resolve({ sent: 0, failed: 0 });
  lastRun = Date.now();
  running = doRun().finally(() => (running = null));
  return running;
}

async function doRun(): Promise<{ sent: number; failed: number }> {
  const s = await getAutomation();
  const channels: Channel[] = [...(emailConfigured() ? (["email"] as const) : []), ...(whatsappConfigured() ? (["whatsapp"] as const) : [])];
  if (!s.enabled || !channels.length) return { sent: 0, failed: 0 };
  const t = today();
  const [bookings, templates, business] = await Promise.all([listBookings({ includeCancelled: false }), getTemplates(), getBusiness()]);
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  let sent = 0;
  let failed = 0;
  for (const b of bookings) {
    for (const kind of dueKinds(b, s, t)) {
      for (const channel of channels) {
        const to = channel === "email" ? b.email : b.phone;
        if (!to) continue;
        const ref = db().collection(COL.messages).doc(`${b.id}_${kind}_${channel}`);
        try {
          await ref.create({ bookingId: b.id, guestName: b.guestName, kind, channel, to, status: "sending", at: new Date().toISOString() });
        } catch {
          continue; // already sent (or being sent)
        }
        try {
          if (channel === "email") {
            const text = fillTemplate(templates[kind], b, {
              propertyName: propertyName(b.propertySlug),
              mapLink: PROPERTY_DATA[b.propertySlug]?.map?.link ?? "",
              business: business.name,
              phone: business.phone,
              reviewLink: `${site}/reviews`,
            });
            await sendEmail(to, `${SUBJECT[kind]} · ${propertyName(b.propertySlug)}`, text);
          } else {
            await sendWhatsAppTemplate(to, `aera_${kind}`, [b.guestName.split(" ")[0] || b.guestName, propertyName(b.propertySlug), b.checkIn, b.checkOut]);
          }
          await ref.update({ status: "sent" });
          sent++;
        } catch (err) {
          await ref.update({ status: "failed", error: (err instanceof Error ? err.message : "Unknown error").slice(0, 300) });
          failed++;
        }
      }
    }
  }
  if (sent || failed) await logActivity("message", "Automatic messages", `${sent} sent${failed ? `, ${failed} failed` : ""}`, "Automatic");
  return { sent, failed };
}
