import Link from "next/link";
import { AlertTriangle, MessageCircle, Phone, Repeat, StickyNote } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { listBookings, listGuestProfiles, listRequests, propertyName } from "@/lib/data";
import { guestKey } from "@/lib/guests";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { inr } from "@/lib/format";
import { acceptRequestAction, declineRequestAction } from "@/app/su/actions";
import { ActionButton } from "@/components/su/client";
import { Badge, DbError, Empty, PageHeader } from "@/components/su/ui";
import type { BookingRequest, GuestProfile } from "@/lib/types";

export const dynamic = "force-dynamic";

function waLink(r: BookingRequest) {
  const digits = r.phone.replace(/\D/g, "");
  const number = digits.length === 10 ? "91" + digits : digits;
  const text = `Hi ${r.name}, thank you for your booking request for ${propertyName(r.propertySlug)} (${fmtDate(r.checkIn)} to ${fmtDate(r.checkOut)}, ${r.guests} guests). The total is ${inr(r.quote)}.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

function Card({ r, profile, stays }: { r: BookingRequest; profile?: GuestProfile; stays: number }) {
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-stone-900">{r.name} <span className="text-sm font-normal text-stone-500">· {r.guests} guest{r.guests === 1 ? "" : "s"}</span></p>
          <p className="text-sm text-stone-600">{propertyName(r.propertySlug)} · {fmtDate(r.checkIn)} → {fmtDate(r.checkOut)} · {r.nights} night{r.nights === 1 ? "" : "s"}</p>
          <p className="mt-1 text-sm"><span className="font-medium text-stone-900">{inr(r.quote)}</span> <span className="text-stone-400">quoted · received {fmtDateTime(r.createdAt)}</span></p>
          {(profile?.blacklisted || stays > 0) && (
            <div className="mt-2 flex flex-wrap gap-1">
              {profile?.blacklisted && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700"><AlertTriangle className="h-3 w-3" aria-hidden /> Blacklisted: {profile.reason}</span>}
              {stays > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700"><Repeat className="h-3 w-3" aria-hidden /> Stayed {stays} time{stays === 1 ? "" : "s"} before</span>}
            </div>
          )}
          {profile?.notes && <p className="mt-2 flex gap-1.5 text-sm text-amber-800"><StickyNote className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" aria-hidden />{profile.notes}</p>}
          {r.message && <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-sm italic text-stone-600">{r.message}</p>}
          <div className="mt-2 flex flex-wrap gap-3 text-sm">
            <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 text-brand hover:underline"><Phone className="h-3.5 w-3.5" aria-hidden />{r.phone}</a>
            <a href={waLink(r)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline"><MessageCircle className="h-3.5 w-3.5" aria-hidden />WhatsApp</a>
            {r.email && <a href={`mailto:${r.email}`} className="text-brand hover:underline">{r.email}</a>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.status === "new" ? (
            <>
              <ActionButton className="btn-danger" label="Decline" confirm={`Decline ${r.name}'s request?`} action={declineRequestAction.bind(null, r.id)} />
              <ActionButton className="btn-primary" label="Accept as booking" pendingLabel="Adding…" action={acceptRequestAction.bind(null, r.id, undefined)}
                confirm={profile?.blacklisted ? `${r.name} is on your blacklist (${profile.reason}). Accept anyway?` : undefined} />
            </>
          ) : r.status === "accepted" ? (
            <div className="text-right">
              <Badge tone="green">Accepted</Badge>
              <Link href={`/su/calendar?month=${r.checkIn.slice(0, 7)}&day=${r.checkIn}`} className="mt-1 block text-xs text-brand hover:underline">Open in calendar</Link>
            </div>
          ) : (
            <Badge tone="red">Declined</Badge>
          )}
        </div>
      </div>
    </li>
  );
}

export default async function RequestsPage() {
  await requireSu();
  try {
    const [all, profiles, bookings] = await Promise.all([listRequests(), listGuestProfiles(), listBookings()]);
    const stayCount = new Map<string, number>();
    for (const b of bookings) {
      if (b.status !== "checked_out") continue;
      const k = guestKey(b.phone, b.email, b.guestName);
      stayCount.set(k, (stayCount.get(k) ?? 0) + 1);
    }
    const card = (r: BookingRequest) => {
      const k = guestKey(r.phone, r.email, r.name);
      return <Card key={r.id} r={r} profile={profiles.get(k)} stays={stayCount.get(k) ?? 0} />;
    };
    const open = all.filter((r) => r.status === "new");
    const done = all.filter((r) => r.status !== "new").slice(0, 30);
    return (
      <>
        <PageHeader title="Requests" subtitle="Booking requests sent from the website. Accepting one adds it to the calendar as a confirmed booking." />
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-400">Waiting for you ({open.length})</h2>
        {open.length ? <ul className="space-y-3">{open.map(card)}</ul> : <Empty>No new requests. They appear here when guests ask to book on the website.</Empty>}
        {done.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-stone-400">Handled</h2>
            <ul className="space-y-3 opacity-90">{done.map(card)}</ul>
          </>
        )}
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Requests" /><DbError error={err} /></>);
  }
}
