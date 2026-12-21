import Link from "next/link";
import { AlertTriangle, Repeat, Search, StickyNote } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { listBookings, listGuestProfiles, listRequests, propertyName } from "@/lib/data";
import { guestKey } from "@/lib/guests";
import { GuestEditor } from "./GuestEditor";
import { fmtDate } from "@/lib/dates";
import { inr, plural } from "@/lib/format";
import { DbError, Empty, PageHeader, StatusBadge } from "@/components/su/ui";
import type { Booking, BookingRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

type Guest = {
  key: string;
  name: string;
  phone: string;
  email: string;
  bookings: Booking[];
  requests: BookingRequest[];
  spent: number;
  paid: number;
  nights: number;
  lastStay: string;
  firstSeen: string;
};

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; show?: string }> }) {
  await requireSu();
  const { q = "", sort = "recent", show = "all" } = await searchParams;
  try {
    const [bookings, requests, profiles] = await Promise.all([listBookings({ includeCancelled: true }), listRequests(), listGuestProfiles()]);
    const map = new Map<string, Guest>();
    const get = (phone: string, email: string, name: string, seen: string) => {
      const k = guestKey(phone, email, name);
      let g = map.get(k);
      if (!g) {
        g = { key: k, name, phone, email, bookings: [], requests: [], spent: 0, paid: 0, nights: 0, lastStay: "", firstSeen: seen };
        map.set(k, g);
      }
      if (!g.phone && phone) g.phone = phone;
      if (!g.email && email) g.email = email;
      if (seen < g.firstSeen) g.firstSeen = seen;
      return g;
    };
    for (const b of bookings) {
      const g = get(b.phone, b.email, b.guestName, b.createdAt);
      g.bookings.push(b);
      if (b.status !== "cancelled") {
        g.spent += b.amount;
        g.paid += b.amountPaid;
        g.nights += b.nights;
        if (b.checkIn > g.lastStay) g.lastStay = b.checkIn;
      }
    }
    for (const r of requests) get(r.phone, r.email, r.name, r.createdAt).requests.push(r);

    const needle = q.trim().toLowerCase();
    const stays = (g: Guest) => g.bookings.filter((b) => b.status !== "cancelled").length;
    let guests = [...map.values()]
      .filter((g) => !needle || `${g.name} ${g.phone} ${g.email}`.toLowerCase().includes(needle))
      .filter((g) => show === "repeat" ? stays(g) > 1 : show === "blacklist" ? profiles.get(g.key)?.blacklisted : show === "notes" ? Boolean(profiles.get(g.key)?.notes) : true);
    guests.sort((a, b) =>
      sort === "spent" ? b.spent - a.spent : sort === "stays" ? b.bookings.length - a.bookings.length : sort === "name" ? a.name.localeCompare(b.name) : (b.lastStay || b.firstSeen).localeCompare(a.lastStay || a.firstSeen),
    );
    const total = map.size;
    const repeat = [...map.values()].filter((g) => stays(g) > 1).length;
    const blacklisted = [...map.values()].filter((g) => profiles.get(g.key)?.blacklisted).length;
    guests = guests.slice(0, 300);

    return (
      <>
        <PageHeader title="Users" subtitle={`${total} guest${total === 1 ? "" : "s"} from bookings and website requests · ${repeat} came back more than once${blacklisted ? ` · ${blacklisted} blacklisted` : ""}`}>
          <form className="flex flex-wrap gap-2" role="search">
            <label className="relative w-full sm:w-auto">
              <span className="sr-only">Search guests</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />
              <input name="q" defaultValue={q} placeholder="Name, phone or email" className="field w-full pl-9 sm:w-56" />
            </label>
            <select name="sort" defaultValue={sort} className="field w-auto" aria-label="Sort by">
              <option value="recent">Most recent</option>
              <option value="spent">Most spent</option>
              <option value="stays">Most stays</option>
              <option value="name">Name</option>
            </select>
            <select name="show" defaultValue={show} className="field w-auto" aria-label="Show">
              <option value="all">All guests</option>
              <option value="repeat">Repeat guests</option>
              <option value="blacklist">Blacklisted</option>
              <option value="notes">With notes</option>
            </select>
            <button className="btn-ghost">Go</button>
          </form>
        </PageHeader>

        {guests.length ? (
          <ul className="space-y-2">
            {guests.map((g) => (
              <li key={g.key} className="card">
                <details className="group">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-6 gap-y-1 p-4 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-[180px] flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 font-medium text-stone-900">
                        {g.name}
                        {stays(g) > 1 && <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700"><Repeat className="h-3 w-3" aria-hidden /> Repeat</span>}
                        {profiles.get(g.key)?.blacklisted && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700"><AlertTriangle className="h-3 w-3" aria-hidden /> Blacklisted</span>}
                        {profiles.get(g.key)?.notes && <StickyNote className="h-3.5 w-3.5 text-amber-700" aria-label="Has notes" />}
                      </p>
                      <p className="text-xs text-stone-500">{[g.phone, g.email].filter(Boolean).join(" · ") || "No contact saved"}</p>
                    </div>
                    <div className="text-sm"><span className="font-medium">{plural(g.bookings.filter((b) => b.status !== "cancelled").length, "stay")}</span> <span className="text-stone-500">· {plural(g.nights, "night")}</span></div>
                    <div className="text-sm"><span className="font-medium">{inr(g.spent)}</span> <span className="text-stone-500">spent</span>{g.spent > g.paid && <span className="text-amber-700"> · {inr(g.spent - g.paid)} due</span>}</div>
                    <div className="text-sm text-stone-500">{g.lastStay ? `Last stay ${fmtDate(g.lastStay)}` : `${g.requests.length} request${g.requests.length === 1 ? "" : "s"}`}</div>
                    <span className="text-xs text-brand group-open:hidden">Show</span><span className="hidden text-xs text-brand group-open:inline">Hide</span>
                  </summary>
                  <div className="border-t border-stone-100 px-4 pb-4 pt-3">
                    <ul className="space-y-1.5 text-sm">
                      {g.bookings.sort((a, b) => b.checkIn.localeCompare(a.checkIn)).map((b) => (
                        <li key={b.id} className="flex flex-wrap items-center gap-2">
                          <Link href={`/su/calendar?month=${b.checkIn.slice(0, 7)}&day=${b.checkIn}`} className="text-brand hover:underline">{fmtDate(b.checkIn)} – {fmtDate(b.checkOut)}</Link>
                          <span className="text-stone-600">{propertyName(b.propertySlug)} · {b.guests} guests · {inr(b.amount)}</span>
                          <StatusBadge status={b.status} />
                          {b.checkinInfo?.idType && <span className="text-xs text-stone-400">{b.checkinInfo.idType}{b.checkinInfo.idNumber ? ` ••${b.checkinInfo.idNumber.slice(-4)}` : ""}</span>}
                        </li>
                      ))}
                      {g.requests.map((r) => (
                        <li key={r.id} className="text-stone-500">Website request {fmtDate(r.createdAt.slice(0, 10))}: {propertyName(r.propertySlug)}, {fmtDate(r.checkIn)} – {fmtDate(r.checkOut)} ({r.status})</li>
                      ))}
                    </ul>
                    <GuestEditor
                      guestKey={g.key}
                      name={g.name}
                      phone={g.phone}
                      initial={{ notes: profiles.get(g.key)?.notes ?? "", blacklisted: Boolean(profiles.get(g.key)?.blacklisted), reason: profiles.get(g.key)?.reason ?? "" }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{needle ? "No guest matches your search." : "Guests appear here once you add bookings or receive website requests."}</Empty>
        )}
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Users" /><DbError error={err} /></>);
  }
}
