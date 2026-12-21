import { createHmac, timingSafeEqual } from "crypto";

/** The public address of the site (set NEXT_PUBLIC_SITE_URL once it is online). */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function isLocalUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(url);
}

/** A secret key per property, so only Airbnb/Booking.com (who get the full link) can read the calendar. */
export function feedKey(slug: string): string {
  const secret = process.env.SU_SESSION_SECRET || "";
  return createHmac("sha256", secret + ":calendar-feed").update(slug).digest("base64url").slice(0, 32);
}

export function checkFeedKey(slug: string, key: string | null): boolean {
  if (!key || !process.env.SU_SESSION_SECRET) return false;
  const a = Buffer.from(feedKey(slug));
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function feedUrl(slug: string): string {
  return `${siteUrl()}/api/ical/${slug}?key=${feedKey(slug)}`;
}

function icsDate(d: string): string {
  return d.replace(/-/g, "");
}

/** iCalendar text: one all-day event per booked or blocked range. */
export function buildIcs(name: string, events: { uid: string; start: string; end: string; summary: string }[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AeraLiving//Owner dashboard//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${name.replace(/[\r\n,;]/g, " ")} (AeraLiving)`,
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(e.start)}`,
      `DTEND;VALUE=DATE:${icsDate(e.end)}`,
      `SUMMARY:${e.summary.replace(/[\r\n,;]/g, " ")}`,
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
