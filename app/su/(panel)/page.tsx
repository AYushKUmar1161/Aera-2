import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BedDouble, CalendarCheck, Inbox, IndianRupee, Layers, LogIn, LogOut, Sparkles, TrendingUp, Users, Wrench } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getProperties, listActivity, listBlocks, listBookings, listExpenses, listHousekeeping, listIncome, listMaintenance, listRequests, propertyName } from "@/lib/data";
import { addDays, fmtDate, fmtDateTime, monthStart, nextMonthStart, PERIODS, periodRange, today } from "@/lib/dates";
import { inr, plural } from "@/lib/format";
import { dayView, monthlySeries, summarize } from "@/lib/stats";
import { Donut, TrendChart } from "@/components/su/charts";
import { FilterSelect } from "@/components/su/client";
import { NewBookingButton } from "@/components/su/BookingForms";
import { toOptions } from "@/lib/options";
import { remindersFor, taskView } from "@/lib/reminders";
import { TaskList } from "./reminders/TaskClient";
import { DbError, Empty, PageHeader, Section, StatCard, StatusBadge } from "@/components/su/ui";
import { BLOCK_SOURCE_LABEL, HOUSEKEEPING_STATUSES, type Block, type Booking, type HousekeepingStatus, type PropertyInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const ROOM_TONE: Record<HousekeepingStatus, string> = {
  dirty: "bg-red-50 text-red-700",
  cleaning: "bg-amber-50 text-amber-800",
  clean: "bg-emerald-50 text-emerald-800",
  inspected: "bg-sky-50 text-sky-800",
};

/** One photo card per property: who is there today and whether the room is ready. */
function StayCard({ p, t, bookings, blocks, room }: { p: PropertyInfo; t: string; bookings: Booking[]; blocks: Block[]; room?: HousekeepingStatus }) {
  const mine = bookings.filter((b) => b.propertySlug === p.slug);
  const leaving = mine.find((b) => b.checkOut === t);
  const arriving = mine.find((b) => b.checkIn === t);
  const staying = mine.find((b) => b.checkIn <= t && b.checkOut > t);
  const block = blocks.find((k) => k.propertySlug === p.slug && k.start <= t && k.end > t);
  const next = mine.find((b) => b.checkIn > t);
  let state: { dot: string; label: string; line: string };
  if (leaving && arriving) state = { dot: "bg-clay", label: "Turnover today", line: `${leaving.guestName} leaves · ${arriving.guestName} arrives` };
  else if (arriving) state = { dot: "bg-sky-500", label: "Arriving today", line: `${arriving.guestName} · ${plural(arriving.guests, "guest")} · ${plural(arriving.nights, "night")}` };
  else if (staying) state = { dot: "bg-brand", label: "Occupied", line: `${staying.guestName} · until ${fmtDate(staying.checkOut, false)}` };
  else if (block) state = { dot: "bg-rose-400", label: block.source !== "manual" ? `Booked on ${BLOCK_SOURCE_LABEL[block.source]}` : "Blocked", line: block.reason || `until ${fmtDate(block.end, false)}` };
  else if (leaving) state = { dot: "bg-amber-400", label: "Check-out today", line: `${leaving.guestName} leaves at 11:00` };
  else state = { dot: "bg-stone-300", label: "Free tonight", line: next ? `Next: ${next.guestName}, ${fmtDate(next.checkIn, false)}` : "No upcoming stays" };
  const roomStatus = room ?? (leaving ? "dirty" : "clean");
  const roomLabel = HOUSEKEEPING_STATUSES.find((s) => s.key === roomStatus)?.label ?? roomStatus;
  return (
    <Link href={`/su/calendar?property=${p.slug}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5">
      <div className="relative h-36 overflow-hidden">
        {p.image ? (
          <Image src={p.image} alt="" fill sizes="(min-width: 1280px) 300px, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#e7dccb] to-[#cdbfa8]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        <p className="absolute bottom-3 left-4 right-4 truncate font-serif text-2xl font-semibold text-white drop-shadow">{p.name}</p>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-stone-900"><span className={`h-2 w-2 rounded-full ${state.dot}`} />{state.label}</p>
        <p className="truncate text-xs text-stone-500">{state.line}</p>
        <span className={`mt-auto w-fit rounded-full px-2 py-0.5 text-[11px] font-medium ${ROOM_TONE[roomStatus]}`}>{roomLabel}</span>
      </div>
    </Link>
  );
}

function GuestLine({ b, note }: { b: Booking; note: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-stone-900">{b.guestName}</p>
        <p className="truncate text-xs text-stone-500">{propertyName(b.propertySlug)} · {note}</p>
      </div>
      <StatusBadge status={b.status} />
    </li>
  );
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const user = await requireSu();
  const owner = user.role === "owner";
  const { period } = await searchParams;
  const range = periodRange(period);
  try {
    const [properties, bookings, blocks, expenses, income, activity, requests, maintenance, rooms] = await Promise.all([
      getProperties(),
      listBookings(),
      listBlocks(),
      listExpenses(),
      listIncome(),
      listActivity(6),
      listRequests("new"),
      listMaintenance(),
      listHousekeeping(today()),
    ]);
    const r = await remindersFor(user);
    const s = summarize({ from: range.from, to: range.to, bookings, blocks, expenses, income, properties });
    const t = today();
    // Trend: the six months up to the end of the chosen period (never beyond this month, except "next month").
    const [ty, tm] = t.split("-").map(Number);
    const thisMonthEnd = nextMonthStart(ty, tm);
    const trendTo = range.key === "next-month" || range.to <= thisMonthEnd ? range.to : thisMonthEnd;
    const [ey, em] = trendTo.split("-").map(Number);
    const trendFrom = monthStart(em > 6 ? ey : ey - 1, em > 6 ? em - 6 : em + 6);
    const series = monthlySeries({ from: trendFrom, to: trendTo, bookings, expenses, income, limit: 6 });
    const day = dayView(bookings, t);
    const upcoming = bookings.filter((b) => b.checkIn > t && b.checkIn <= addDays(t, 7));
    const dues = bookings.filter((b) => b.amount > b.amountPaid && b.checkOut >= t).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    const active = properties.filter((p) => p.active).length;
    const free = Math.max(0, s.capacity - s.nightsSold - s.blockedNights);
    const toClean = [...new Set(day.departures.map((b) => b.propertySlug))].filter((slug) => {
      const st = rooms.get(slug)?.status;
      return st !== "clean" && st !== "inspected";
    }).length;
    const openJobs = maintenance.filter((m) => m.status === "open");
    const urgentJobs = openJobs.filter((m) => m.priority === "urgent").length;
    const deposits = bookings.reduce((x, b) => x + (b.depositHeld ?? 0), 0);
    const strip = [
      { label: "Check-ins", value: day.arrivals.length, icon: LogIn, href: "/su/calendar", tone: "text-brand" },
      { label: "Check-outs", value: day.departures.length, icon: LogOut, href: "/su/calendar", tone: "text-clay" },
      { label: "Staying tonight", value: day.inHouse.length, icon: Users, href: "/su/calendar", tone: "text-sky-700" },
      { label: "Rooms to clean", value: toClean, icon: Sparkles, href: "/su/housekeeping", tone: toClean ? "text-red-700" : "text-stone-500" },
      { label: urgentJobs ? `Repairs · ${urgentJobs} urgent` : "Open repairs", value: openJobs.length, icon: Wrench, href: "/su/maintenance", tone: urgentJobs ? "text-red-700" : "text-stone-500" },
      { label: "New requests", value: requests.length, icon: Inbox, href: "/su/requests", tone: requests.length ? "text-brand" : "text-stone-500" },
    ];
    const propertyOptions = toOptions(properties);

    return (
      <>
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="su-eyebrow mb-2">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}</p>
            <h1 className="font-serif text-5xl font-semibold leading-none tracking-tight text-stone-900 md:text-6xl">{greeting()}</h1>
            <p className="mt-3 max-w-xl text-sm text-stone-500">
              {plural(day.arrivals.length, "arrival")}, {plural(day.departures.length, "departure")} and {plural(day.inHouse.length, "stay")} tonight
              {requests.length ? <> · <Link href="/su/requests" className="font-medium text-clay hover:underline">{plural(requests.length, "new request")}</Link></> : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {owner && <FilterSelect name="period" label="Period" value={range.key} options={PERIODS.map((p) => ({ value: p.key, label: p.label }))} />}
            <NewBookingButton properties={propertyOptions} />
          </div>
        </div>

        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-serif text-2xl font-semibold text-stone-900">Your stays today</h2>
          <Link href="/su/housekeeping" className="text-xs font-medium text-clay hover:underline">Housekeeping</Link>
        </div>
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {properties.filter((p) => p.active).map((p) => (
            <StayCard key={p.slug} p={p} t={t} bookings={bookings} blocks={blocks} room={rooms.get(p.slug)?.status} />
          ))}
        </div>

        {r.count > 0 && (
          <section className="card mb-8 p-5 md:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-stone-900">Needs attention</h2>
              <Link href="/su/reminders" className="text-xs font-medium text-clay hover:underline">All reminders</Link>
            </div>
            <div className="grid gap-x-8 gap-y-2 lg:grid-cols-2 [&>*]:min-w-0">
              {r.dueNow.length > 0 && <TaskList tasks={r.dueNow.map(taskView)} today />}
              {r.auto.length > 0 && (
                <ul className="space-y-2">
                  {r.auto.map((a) => (
                    <li key={a.key}>
                      <Link href={a.href} className="flex items-start gap-2 rounded-xl bg-stone-50 px-3 py-2 text-sm hover:bg-stone-100">
                        <span className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${a.tone === "red" ? "bg-red-500" : a.tone === "amber" ? "bg-amber-400" : "bg-sky-500"}`} />
                        <span className="min-w-0"><span className="block font-medium text-stone-900">{a.title}</span><span className="block truncate text-xs text-stone-500">{a.detail}</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        <nav aria-label="Today" className="card mb-8 grid grid-cols-2 divide-stone-100 overflow-hidden sm:grid-cols-3 xl:grid-cols-6 xl:divide-x">
          {strip.map((x) => (
            <Link key={x.label} href={x.href} className="flex items-center gap-3 border-b border-stone-100 px-5 py-4 transition hover:bg-stone-50 xl:border-b-0">
              <x.icon className={`h-5 w-5 flex-shrink-0 ${x.tone}`} aria-hidden />
              <div className="min-w-0">
                <p className="font-serif text-3xl font-semibold leading-none text-stone-900">{x.value}</p>
                <p className="mt-1 truncate text-[11px] text-stone-500">{x.label}</p>
              </div>
            </Link>
          ))}
        </nav>

        {owner && (
          <>
        <p className="su-eyebrow mb-3">{range.label}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:[&>*:last-child]:col-span-2 lg:grid-cols-6 lg:[&>*]:col-span-2 lg:[&>*:nth-child(n+4)]:col-span-3 xl:grid-cols-5 xl:[&>*]:col-span-1 xl:[&>*:nth-child(n+4)]:col-span-1">
          <StatCard icon={BedDouble} label="Active properties" value={String(active)} hint={deposits ? `${inr(deposits)} deposits held` : `${properties.length} in total`} />
          <StatCard icon={CalendarCheck} label="Bookings" value={String(s.bookings)} hint={`${plural(s.guests, "guest")} arriving · ${range.label.toLowerCase()}`} tone="blue" />
          <StatCard icon={IndianRupee} label="Income" value={inr(s.revenue + s.otherIncome)} hint={`${inr(s.collected)} collected so far`} />
          <StatCard icon={Layers} label="Expenses" value={inr(s.expenses)} tone="amber" />
          <StatCard icon={TrendingUp} label="Net profit" value={inr(s.profit)} tone={s.profit < 0 ? "red" : "green"} hint="Income minus expenses" />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-5">
          <Section title="Occupancy" className="min-w-0 lg:col-span-2">
            {s.capacity > 0 ? (
              <Donut
                centre={`${s.occupancy}%`}
                sub="occupied"
                parts={[
                  { label: "Occupied", value: s.nightsSold, color: "#2d6a4f" },
                  { label: "Blocked", value: s.blockedNights, color: "#d99a78" },
                  { label: "Available", value: free, color: "#d9e3d3" },
                ]}
              />
            ) : (
              <Empty>No nights to count yet for this period.</Empty>
            )}
            <p className="mt-3 text-xs text-stone-400">{s.nightsSold} of {s.capacity} property-nights booked · {range.label.toLowerCase()}</p>
          </Section>
          <Section title="Income trend" className="min-w-0 lg:col-span-3" action={<Link href="/su/revenue" className="text-xs font-medium text-brand hover:underline">Details</Link>}>
            {series.some((m) => m.revenue || m.expenses) ? <TrendChart series={series} /> : <Empty>Income will show here once you add bookings.</Empty>}
          </Section>
        </div>

          </>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Section title="Arriving and leaving" className="min-w-0">
            <ul className="space-y-2">
              {day.arrivals.map((b) => <GuestLine key={"a" + b.id} b={b} note={`arrives · ${b.guests} guests · ${b.nights} nights`} />)}
              {day.departures.map((b) => <GuestLine key={"d" + b.id} b={b} note="leaves today" />)}
              {!day.arrivals.length && !day.departures.length && <Empty>No check-ins or check-outs today ({fmtDate(t)}).</Empty>}
            </ul>
            {upcoming.length > 0 && (
              <>
                <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-stone-400">Next 7 days</p>
                <ul className="space-y-2">{upcoming.slice(0, 5).map((b) => <GuestLine key={"u" + b.id} b={b} note={`arrives ${fmtDate(b.checkIn, false)}`} />)}</ul>
              </>
            )}
          </Section>

          <Section title="Money to collect" className="min-w-0" action={<span className="text-xs text-stone-400">{inr(dues.reduce((x, b) => x + b.amount - b.amountPaid, 0))}</span>}>
            {dues.length ? (
              <ul className="space-y-2">
                {dues.slice(0, 6).map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-stone-900">{b.guestName}</p>
                      <p className="truncate text-xs text-stone-500">{propertyName(b.propertySlug)} · {fmtDate(b.checkIn, false)}</p>
                    </div>
                    <span className="flex-shrink-0 font-medium text-amber-700">{inr(b.amount - b.amountPaid)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing pending. Every current and upcoming stay is fully paid.</Empty>
            )}
            {dues.length > 6 && <Link href="/su/revenue" className="mt-3 inline-block text-xs font-medium text-brand hover:underline">See all {dues.length}</Link>}
          </Section>

          {owner && (
          <Section title="Recent activity" className="min-w-0" action={<Link href="/su/activity" className="flex items-center gap-1 text-xs font-medium text-brand hover:underline">View all <ArrowRight className="h-3 w-3" /></Link>}>
            {requests.length > 0 && (
              <Link href="/su/requests" className="mb-3 flex items-center justify-between rounded-xl bg-brand-soft px-3 py-2 text-sm font-medium text-brand-dark hover:opacity-90">
                {plural(requests.length, "new website request")} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            {activity.length ? (
              <ul className="space-y-3">
                {activity.map((a) => (
                  <li key={a.id} className="text-sm">
                    <p className="font-medium text-stone-900">{a.action}</p>
                    <p className="truncate text-xs text-stone-500">{a.detail}</p>
                    <p className="text-[11px] text-stone-400">{fmtDateTime(a.at)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing yet. Actions you take will be listed here.</Empty>
            )}
          </Section>
          )}
        </div>
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <DbError error={err} />
      </>
    );
  }
}
