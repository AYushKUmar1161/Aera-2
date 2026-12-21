import Link from "next/link";
import { ChevronLeft, ChevronRight, LogIn, LogOut, Moon, Sparkles } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getProperties, listBookings, listHousekeeping } from "@/lib/data";
import { addDays, fmtDate, isDate, today } from "@/lib/dates";
import { plural } from "@/lib/format";
import { DbError, Empty, PageHeader, Section } from "@/components/su/ui";
import { HOUSEKEEPING_STATUSES, type HousekeepingStatus } from "@/lib/types";
import { RoomStatus } from "./RoomStatus";

export const dynamic = "force-dynamic";

const TONE: Record<HousekeepingStatus, string> = {
  dirty: "bg-red-50 text-red-700",
  cleaning: "bg-amber-50 text-amber-800",
  clean: "bg-emerald-50 text-emerald-800",
  inspected: "bg-sky-50 text-sky-800",
};

export default async function HousekeepingPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireSu("ops");
  const sp = await searchParams;
  const t = today();
  const date = isDate(sp.date) ? sp.date : t;
  try {
    const [properties, bookings, entries] = await Promise.all([
      getProperties(),
      listBookings({ from: addDays(date, -1), to: addDays(date, 8) }),
      listHousekeeping(date),
    ]);
    const rows = properties.filter((p) => p.active).map((p) => {
      const mine = bookings.filter((b) => b.propertySlug === p.slug);
      const leaving = mine.find((b) => b.checkOut === date);
      const arriving = mine.find((b) => b.checkIn === date);
      const staying = mine.find((b) => b.checkIn < date && b.checkOut > date);
      const entry = entries.get(p.slug);
      // A room is dirty after guests leave, until someone marks it.
      const status: HousekeepingStatus = entry?.status ?? (leaving ? "dirty" : "clean");
      const urgent = Boolean(leaving && arriving && status !== "clean" && status !== "inspected");
      return { p, leaving, arriving, staying, status, note: entry?.note ?? "", urgent };
    });
    rows.sort((a, b) => Number(b.urgent) - Number(a.urgent) || Number(Boolean(b.leaving)) - Number(Boolean(a.leaving)));
    const toClean = rows.filter((r) => r.status === "dirty" || r.status === "cleaning").length;
    const turnovers = Array.from({ length: 7 }, (_, i) => addDays(date, i + 1)).map((d) => ({
      d,
      list: bookings.filter((b) => b.checkOut === d),
    })).filter((x) => x.list.length);

    return (
      <>
        <PageHeader title="Housekeeping" subtitle={`${fmtDate(date)} · ${plural(toClean, "room")} to clean`}>
          <div className="flex items-center gap-1">
            <Link href={`/su/housekeeping?date=${addDays(date, -1)}`} className="btn-ghost px-2" aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></Link>
            {date !== t && <Link href="/su/housekeeping" className="btn-ghost">Today</Link>}
            <Link href={`/su/housekeeping?date=${addDays(date, 1)}`} className="btn-ghost px-2" aria-label="Next day"><ChevronRight className="h-4 w-4" /></Link>
          </div>
        </PageHeader>

        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <section key={r.p.slug} className={`card p-4 ${r.urgent ? "ring-2 ring-amber-300" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-serif text-xl font-semibold text-stone-900">{r.p.name}</h2>
                  <p className="text-xs text-stone-500">{r.p.bedrooms} bedroom{r.p.bedrooms === 1 ? "" : "s"}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${TONE[r.status]}`}>{HOUSEKEEPING_STATUSES.find((s) => s.key === r.status)?.label}</span>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {r.leaving && <li className="flex items-center gap-2 text-stone-700"><LogOut className="h-4 w-4 text-amber-700" aria-hidden /> {r.leaving.guestName} leaves by 11 AM</li>}
                {r.arriving && <li className="flex items-center gap-2 text-stone-700"><LogIn className="h-4 w-4 text-brand" aria-hidden /> {r.arriving.guestName} arrives from 2 PM · {plural(r.arriving.guests, "guest")}{r.arriving.checkinInfo?.arrivalTime ? ` · expected ${r.arriving.checkinInfo.arrivalTime}` : ""}</li>}
                {r.staying && !r.leaving && <li className="flex items-center gap-2 text-stone-700"><Moon className="h-4 w-4 text-sky-700" aria-hidden /> {r.staying.guestName} is staying (tidy on request)</li>}
                {!r.leaving && !r.arriving && !r.staying && <li className="flex items-center gap-2 text-stone-500"><Sparkles className="h-4 w-4" aria-hidden /> Empty today</li>}
              </ul>
              {r.urgent && <p className="mt-2 text-xs font-medium text-amber-800">Same-day turnover: clean between 11 AM and 2 PM.</p>}
              <RoomStatus slug={r.p.slug} date={date} status={r.status} note={r.note} />
            </section>
          ))}
        </div>

        <Section title="Coming up: rooms to clean" className="mt-4">
          {turnovers.length ? (
            <ul className="space-y-2 text-sm">
              {turnovers.map((x) => (
                <li key={x.d} className="flex flex-wrap items-baseline gap-2">
                  <Link href={`/su/housekeeping?date=${x.d}`} className="w-28 font-medium text-brand hover:underline">{fmtDate(x.d, false)}</Link>
                  <span className="text-stone-600">{x.list.map((b) => properties.find((p) => p.slug === b.propertySlug)?.name ?? b.propertySlug).join(", ")}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No check-outs in the next 7 days.</Empty>
          )}
        </Section>
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Housekeeping" /><DbError error={err} /></>);
  }
}
