import { listBlocks, listBookings, propertyName, PROPERTY_SLUGS } from "@/lib/data";
import { addDays, today } from "@/lib/dates";
import { buildIcs, checkFeedKey } from "@/lib/feeds";

export const dynamic = "force-dynamic";

// GET /api/ical/<property>?key=<secret>: this property's booked dates, for Airbnb / Booking.com to import.
// Guest names are never included: each range is just "Not available".
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const key = new URL(request.url).searchParams.get("key");
  if (!PROPERTY_SLUGS.includes(slug) || !checkFeedKey(slug, key)) return new Response("Not found", { status: 404 });
  try {
    const from = addDays(today(), -30);
    const [bookings, blocks] = await Promise.all([listBookings({ property: slug }), listBlocks()]);
    const events = [
      ...bookings.filter((b) => b.checkOut >= from).map((b) => ({ uid: `${b.id}@aeraliving`, start: b.checkIn, end: b.checkOut, summary: "Not available" })),
      // Only blocks set here: dates imported from a site are not sent back to it.
      ...blocks.filter((k) => k.propertySlug === slug && k.source === "manual" && k.end >= from).map((k) => ({ uid: `${k.id}@aeraliving`, start: k.start, end: k.end, summary: "Not available" })),
    ];
    return new Response(buildIcs(propertyName(slug), events), {
      headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
    });
  } catch (err) {
    console.error(err);
    return new Response("Calendar unavailable", { status: 503 });
  }
}
