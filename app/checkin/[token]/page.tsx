import type { Metadata } from "next";
import Image from "next/image";
import { checkinLinkOpen, findByCheckinToken, getBusiness, propertyName } from "@/lib/data";
import { GuestCheckinForm } from "./GuestCheckinForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Online check-in", robots: { index: false, follow: false } };

const pretty = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });

export default async function GuestCheckinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let booking;
  let business = "AeraLiving";
  try {
    booking = await findByCheckinToken(token);
    business = (await getBusiness()).name || business;
  } catch {
    booking = undefined;
  }
  const open = booking && checkinLinkOpen(booking);
  return (
    <main className="su-root min-h-screen px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/brand/aeraliving-logo.jpeg" alt="" width={44} height={44} className="h-11 w-11 rounded-full object-cover" />
          <div>
            <p className="su-eyebrow">Online check-in</p>
            <p className="font-serif text-2xl font-semibold text-stone-900">{business}</p>
          </div>
        </div>
        {!booking || !open ? (
          <div className="card p-6">
            <h1 className="font-serif text-3xl font-semibold text-stone-900">This link has expired</h1>
            <p className="mt-2 text-sm text-stone-600">The stay is over, was cancelled, or the link is wrong. Please contact your host on WhatsApp.</p>
          </div>
        ) : (
          <div className="card p-6">
            <h1 className="font-serif text-4xl font-semibold text-stone-900">Hello {booking.guestName.split(" ")[0]}</h1>
            <p className="mt-2 text-sm text-stone-600">
              {propertyName(booking.propertySlug)} · {pretty(booking.checkIn)} to {pretty(booking.checkOut)}. Please fill this in before you arrive, so check-in takes a minute. Bring the same photo ID with you.
            </p>
            <GuestCheckinForm token={token} guests={booking.guests} initial={(booking.checkinInfo ?? {}) as unknown as Record<string, string>} />
          </div>
        )}
        <p className="mt-6 text-center text-xs text-stone-500">
          Indian law requires us to record every guest&apos;s ID and address (and Form C details for foreign nationals). We keep them only for that, and only staff can see them.
        </p>
      </div>
    </main>
  );
}
