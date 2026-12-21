"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, Lock, Pencil, Phone, Plus, Repeat, StickyNote, Trash2 } from "lucide-react";
import { deleteBlockAction, deleteBookingAction, moveBookingAction, setBookingStatusAction } from "@/app/su/actions";
import { ActionButton, ErrorNote, useAction } from "@/components/su/client";
import { CheckinButton, CheckinLinkButton, PaymentsButton, WhatsAppMenu } from "@/components/su/BookingTools";
import { BlockForm, BookingForm, type PropertyOption } from "@/components/su/BookingForms";
import { STATUS_STYLE, StatusBadge } from "@/components/su/ui";
import { BLOCK_SOURCE_LABEL, SOURCE_LABELS, type Block, type Booking, type MessageTemplates } from "@/lib/types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: string, n: number) => iso(new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000));
const pretty = (d: string) => `${Number(d.slice(8))} ${SHORT[Number(d.slice(5, 7)) - 1]}`;
const longDay = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

type Props = {
  year: number;
  month: number;
  view: "month" | "timeline";
  property: string;
  today: string;
  initialDay: string;
  properties: { slug: string; name: string; active: boolean }[];
  options: PropertyOption[];
  bookings: Booking[];
  blocks: Block[];
  guests: Record<string, { stays: number; blacklisted: boolean; reason: string; notes: string }>;
  messaging: { templates: MessageTemplates; business: string; phone: string; reviewLink: string; maps: Record<string, string> };
};

function monthParam(y: number, m: number) {
  return `${y}-${String(m).padStart(2, "0")}`;
}

export default function CalendarView(p: Props) {
  const router = useRouter();
  const [day, setDay] = useState(p.initialDay);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [adding, setAdding] = useState<null | "booking" | "block">(null);
  const names = useMemo(() => Object.fromEntries(p.properties.map((x) => [x.slug, x.name])), [p.properties]);

  const first = `${monthParam(p.year, p.month)}-01`;
  const gridStart = addDays(first, -new Date(first + "T00:00:00Z").getUTCDay());
  const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  const weeks = Math.ceil((new Date(first + "T00:00:00Z").getUTCDay() + lastDay) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));

  const staysOn = (d: string) => p.bookings.filter((b) => b.checkIn <= d && b.checkOut > d);
  const blocksOn = (d: string) => p.blocks.filter((k) => k.start <= d && k.end > d);
  const prev = p.month === 1 ? monthParam(p.year - 1, 12) : monthParam(p.year, p.month - 1);
  const next = p.month === 12 ? monthParam(p.year + 1, 1) : monthParam(p.year, p.month + 1);
  const href = (patch: Record<string, string>) => {
    const q = new URLSearchParams({ month: monthParam(p.year, p.month), property: p.property, view: p.view, ...patch });
    return `/su/calendar?${q.toString()}`;
  };

  const dayStays = staysOn(day);
  const dayOut = p.bookings.filter((b) => b.checkOut === day);
  const dayBlocks = blocksOn(day);

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div className="card min-w-0 p-4 md:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <Link href={href({ month: prev })} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Previous month"><ChevronLeft className="h-5 w-5" /></Link>
            <Link href={href({ month: next })} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Next month"><ChevronRight className="h-5 w-5" /></Link>
            <h2 className="ml-1 font-serif text-2xl font-semibold text-stone-900">{MONTHS[p.month - 1]} {p.year}</h2>
            <Link href={href({ month: p.today.slice(0, 7), day: p.today })} className="ml-2 rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-600 hover:bg-stone-50">Today</Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-stone-100 p-1 text-sm" role="tablist" aria-label="View">
              {(["month", "timeline"] as const).map((v) => (
                <Link key={v} href={href({ view: v })} role="tab" aria-selected={p.view === v}
                  className={`rounded-lg px-3 py-1 font-medium ${p.view === v ? "bg-brand-dark text-white" : "text-stone-600 hover:text-stone-900"}`}>
                  {v === "month" ? "Month" : "By property"}
                </Link>
              ))}
            </div>
            <label>
              <span className="sr-only">Property</span>
              <select className="field w-auto" value={p.property} onChange={(e) => router.push(href({ property: e.target.value }))}>
                <option value="all">All properties</option>
                {p.properties.map((x) => <option key={x.slug} value={x.slug}>{x.name}{x.active ? "" : " (hidden)"}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-3 text-xs text-stone-500">
          {(["confirmed", "checked_in", "checked_out", "tentative", "blocked"] as const).map((k) => (
            <span key={k} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${STATUS_STYLE[k].dot}`} />{STATUS_STYLE[k].label}</span>
          ))}
        </div>

        {p.view === "month" ? (
          <div className="grid grid-cols-7 gap-1 md:gap-1.5">
            {WEEKDAYS.map((w) => <div key={w} className="pb-1 text-center text-xs font-medium text-stone-400">{w}</div>)}
            {cells.map((d) => {
              const inMonth = d.slice(5, 7) === String(p.month).padStart(2, "0");
              const stays = staysOn(d);
              const blocked = blocksOn(d);
              const selected = d === day;
              const isToday = d === p.today;
              const main = stays.find((b) => b.status === "checked_in") ?? stays[0];
              return (
                <button key={d} type="button" onClick={() => setDay(d)} aria-pressed={selected} aria-label={`${longDay(d)}: ${stays.length} bookings${blocked.length ? ", blocked" : ""}`}
                  className={`flex min-h-[64px] flex-col items-start gap-1 rounded-xl border p-1.5 text-left transition md:min-h-[84px] md:p-2 ${
                    selected ? "border-brand bg-brand-soft/60 ring-2 ring-brand/30" : "border-stone-100 hover:border-stone-300"
                  } ${inMonth ? "bg-white" : "bg-stone-50/70 text-stone-300"}`}>
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${isToday ? "bg-brand-dark text-white" : inMonth ? "text-stone-800" : "text-stone-300"}`}>{Number(d.slice(8))}</span>
                  {stays.length > 0 && (
                    <span className={`w-full truncate rounded-md px-1 py-0.5 text-[10px] font-medium ring-1 md:text-[11px] ${STATUS_STYLE[main.status].chip}`}>
                      <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle ${STATUS_STYLE[main.status].dot}`} />
                      {p.property !== "all" && stays.length === 1 ? main.guestName.split(" ")[0] : `${stays.length} booking${stays.length === 1 ? "" : "s"}`}
                    </span>
                  )}
                  {blocked.length > 0 && (
                    <span className={`w-full truncate rounded-md px-1 py-0.5 text-[10px] font-medium ring-1 md:text-[11px] ${STATUS_STYLE[blocked[0].source !== "manual" ? "airbnb" : "blocked"].chip}`}>
                      {BLOCK_SOURCE_LABEL[blocked[0].source] ?? "Blocked"}{p.property === "all" && blocked.length > 1 ? ` ×${blocked.length}` : ""}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <Timeline {...p} days={Array.from({ length: lastDay }, (_, i) => addDays(first, i))} selected={day} onSelect={setDay} />
        )}
      </div>

      <aside className="card h-fit p-4 md:p-5 xl:sticky xl:top-6">
        <div className="mb-3 flex items-start justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold text-stone-900">{longDay(day)}</h2>
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{dayStays.length} staying</span>
        </div>
        <div className="mb-4 flex gap-2">
          <button className="btn-primary flex-1 px-2" onClick={() => setAdding("booking")}><Plus className="h-4 w-4" aria-hidden /> Booking</button>
          <button className="btn-ghost flex-1 px-2" onClick={() => setAdding("block")}><Lock className="h-4 w-4" aria-hidden /> Block</button>
        </div>

        <ul className="space-y-3">
          {dayStays.map((b) => (
            <li key={b.id} className="rounded-xl border border-stone-100 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900">{b.guestName}</p>
                  <p className="truncate text-xs text-stone-500">{names[b.propertySlug] ?? b.propertySlug}</p>
                </div>
                <StatusBadge status={b.status} />
              </div>
              <p className="mt-2 text-xs text-stone-500">
                {pretty(b.checkIn)} – {pretty(b.checkOut)} · {b.nights} night{b.nights === 1 ? "" : "s"} · {b.guests} guest{b.guests === 1 ? "" : "s"} · {SOURCE_LABELS[b.source] ?? b.source}
              </p>
              <p className="mt-1 text-xs">
                <span className="text-stone-700">{money(b.amount)}</span>
                {b.amount > b.amountPaid ? <span className="text-amber-700"> · {money(b.amount - b.amountPaid)} due</span> : <span className="text-emerald-700"> · paid</span>}
                {(b.depositHeld ?? 0) > 0 && <span className="text-sky-700"> · {money(b.depositHeld!)} deposit held</span>}
              </p>
              {(p.guests[b.id]?.blacklisted || (p.guests[b.id]?.stays ?? 1) > 1) && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {p.guests[b.id]?.blacklisted && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700" title={p.guests[b.id].reason}><AlertTriangle className="h-3 w-3" aria-hidden /> Blacklisted</span>}
                  {(p.guests[b.id]?.stays ?? 1) > 1 && <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700"><Repeat className="h-3 w-3" aria-hidden /> Repeat guest · {p.guests[b.id].stays} stays</span>}
                </div>
              )}
              {b.phone && (
                <a href={`tel:${b.phone}`} className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"><Phone className="h-3 w-3" aria-hidden />{b.phone}</a>
              )}
              {b.checkinInfo && (b.checkinInfo.idType || b.checkinInfo.arrivalTime) && (
                <p className="mt-1 text-xs text-stone-500">
                  {b.checkinInfo.idNumber ? `${b.checkinInfo.idType} ••${b.checkinInfo.idNumber.slice(-4)}` : b.checkinInfo.idType}
                  {b.checkinInfo.arrivalTime ? ` · arrives ${b.checkinInfo.arrivalTime}` : ""}
                  {b.checkinInfo.vehicle ? ` · ${b.checkinInfo.vehicle}` : ""}
                </p>
              )}
              {b.notes && <p className="mt-1 line-clamp-2 text-xs italic text-stone-500">{b.notes}</p>}
              {p.guests[b.id]?.notes && <p className="mt-1 flex gap-1 text-xs text-amber-800"><StickyNote className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden />{p.guests[b.id].notes}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(b.status === "confirmed" || b.status === "tentative") && <CheckinButton booking={b} mark />}
                {b.status === "tentative" && (
                  <ActionButton className="btn-ghost px-2 py-1 text-xs" label="Confirm" action={() => setBookingStatusAction(b.id, "confirmed")} />
                )}
                {b.status === "checked_in" && (
                  <>
                    <ActionButton className="btn-ghost px-2 py-1 text-xs" label="Check out" action={() => setBookingStatusAction(b.id, "checked_out")} />
                    <CheckinButton booking={b} mark={false} />
                  </>
                )}
                {b.status !== "checked_out" && <CheckinLinkButton booking={b} />}
                <PaymentsButton booking={b} />
                <WhatsAppMenu booking={b} templates={p.messaging.templates} today={p.today}
                  ctx={{ propertyName: names[b.propertySlug] ?? b.propertySlug, mapLink: p.messaging.maps[b.propertySlug] ?? "", business: p.messaging.business, phone: p.messaging.phone, reviewLink: p.messaging.reviewLink }} />
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEditing(b)}><Pencil className="h-3 w-3" aria-hidden /> Edit</button>
                <ActionButton className="btn-danger px-2 py-1 text-xs" label="Cancel" confirm={`Cancel ${b.guestName}'s booking? The dates become free again.`} action={() => setBookingStatusAction(b.id, "cancelled")} />
              </div>
            </li>
          ))}
          {dayOut.map((b) => (
            <li key={"out" + b.id} className="rounded-xl bg-stone-50 p-3 text-sm">
              <p className="font-medium text-stone-800">{b.guestName} checks out</p>
              <p className="text-xs text-stone-500">{names[b.propertySlug] ?? b.propertySlug} · 11:00 AM</p>
            </li>
          ))}
          {dayBlocks.map((k) => (
            <li key={k.id} className="flex items-start justify-between gap-2 rounded-xl bg-rose-50/70 p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-rose-800">{k.source !== "manual" ? `Booked on ${BLOCK_SOURCE_LABEL[k.source]}` : "Blocked"}</p>
                <p className="truncate text-xs text-rose-700">{names[k.propertySlug] ?? k.propertySlug} · {pretty(k.start)} – {pretty(addDays(k.end, -1))}{k.reason && k.source === "manual" ? ` · ${k.reason}` : ""}</p>
              </div>
              {k.source === "manual" && (
                <ActionButton className="rounded-lg p-1 text-rose-700 hover:bg-rose-100" title="Remove block" label={<Trash2 className="h-4 w-4" aria-label="Remove block" />}
                  confirm="Remove this block? Guests will be able to book these dates." action={() => deleteBlockAction(k.id)} />
              )}
            </li>
          ))}
          {!dayStays.length && !dayOut.length && !dayBlocks.length && (
            <li className="rounded-xl border border-dashed border-stone-200 p-4 text-center text-sm text-stone-400">Free{p.property === "all" ? " at every property" : ""}.</li>
          )}
        </ul>
      </aside>

      {editing && (
        <BookingFormWithDelete booking={editing} options={p.options} onClose={() => setEditing(null)} />
      )}
      {adding === "booking" && <BookingForm properties={p.options} defaults={{ propertySlug: p.property, checkIn: day }} onClose={() => setAdding(null)} />}
      {adding === "block" && <BlockForm properties={p.options} defaults={{ propertySlug: p.property, start: day }} onClose={() => setAdding(null)} />}
    </div>
  );
}

function BookingFormWithDelete({ booking, options, onClose }: { booking: Booking; options: PropertyOption[]; onClose: () => void }) {
  // Hidden properties still need to appear when editing their bookings.
  const list = options.some((o) => o.slug === booking.propertySlug)
    ? options
    : [...options, { slug: booking.propertySlug, name: booking.propertySlug, pricePerNight: 0, guests: 50, pricing: { base: 0, weekendPrice: 0, seasons: [], longStay: [] } }];
  return <BookingForm properties={list} booking={booking} onClose={onClose} onDelete={() => deleteBookingAction(booking.id)} />;
}

type Drag = { b: Booking; mode: "move" | "end"; grabDay: string; slug: string; checkIn: string; checkOut: string; moved: boolean };

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);

function cellAt(x: number, y: number): { day: string; slug: string } | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day][data-slug]");
  return el ? { day: el.dataset.day!, slug: el.dataset.slug! } : null;
}

function Timeline(p: Props & { days: string[]; selected: string; onSelect: (d: string) => void }) {
  const rows = p.property === "all" ? p.properties : p.properties.filter((x) => x.slug === p.property);
  const names = Object.fromEntries(p.properties.map((x) => [x.slug, x.name]));
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const { pending, error, run, setError } = useAction();

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const cell = cellAt(e.clientX, e.clientY);
      if (!d || !cell) return;
      let next: Drag;
      if (d.mode === "move") {
        const diff = dayDiff(d.grabDay, cell.day);
        const slug = d.b.status === "checked_in" ? d.b.propertySlug : cell.slug;
        next = { ...d, slug, checkIn: addDays(d.b.checkIn, diff), checkOut: addDays(d.b.checkOut, diff) };
      } else {
        const end = addDays(cell.day, 1);
        next = { ...d, checkOut: end > d.b.checkIn ? end : addDays(d.b.checkIn, 1) };
      }
      next.moved = next.slug !== d.b.propertySlug || next.checkIn !== d.b.checkIn || next.checkOut !== d.b.checkOut;
      dragRef.current = next;
      setDrag(next);
    };
    const onUp = () => {
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!d || !d.moved) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      const nights = dayDiff(d.checkIn, d.checkOut);
      const where = d.slug !== d.b.propertySlug ? ` to ${names[d.slug] ?? d.slug}` : "";
      const ok = window.confirm(
        `Move ${d.b.guestName}${where}: ${pretty(d.checkIn)} – ${pretty(d.checkOut)} (${nights} night${nights === 1 ? "" : "s"})?\n\nThe price stays ${money(d.b.amount)}. Edit the booking afterwards if it should change.`,
      );
      if (ok) run(() => moveBookingAction(d.b.id, { propertySlug: d.slug, checkIn: d.checkIn, checkOut: d.checkOut }));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag !== null]);

  function start(e: React.PointerEvent, b: Booking, day: string, mode: "move" | "end") {
    if (e.button !== 0 || pending) return;
    if (b.status === "cancelled" || b.status === "checked_out") return;
    if (mode === "move" && b.status === "checked_in") mode = "end";
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    const d: Drag = { b, mode, grabDay: day, slug: b.propertySlug, checkIn: b.checkIn, checkOut: b.checkOut, moved: false };
    dragRef.current = d;
    setDrag(d);
  }

  return (
    <div>
      <p className="mb-2 text-[11px] text-stone-500">Drag a booking to move it (also to another property). Drag the small handle at its end to change the check-out date.</p>
      <div className={`overflow-x-auto ${drag ? "select-none" : ""}`}>
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-[120px] bg-white p-1 text-left font-medium text-stone-400">Property</th>
              {p.days.map((d) => (
                <th key={d} className={`min-w-[28px] p-1 text-center font-medium ${d === p.today ? "text-brand" : "text-stone-400"}`}>
                  <button type="button" onClick={() => p.onSelect(d)} className={`rounded px-1 ${d === p.selected ? "bg-brand-dark text-white" : ""}`}>{Number(d.slice(8))}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug}>
                <td className="sticky left-0 z-10 truncate border-t border-stone-100 bg-white p-1.5 font-medium text-stone-700">{r.name}</td>
                {p.days.map((d) => {
                  const b = p.bookings.find((x) => x.propertySlug === r.slug && x.checkIn <= d && x.checkOut > d);
                  const k = !b && p.blocks.find((x) => x.propertySlug === r.slug && x.start <= d && x.end > d);
                  const style = b ? STATUS_STYLE[b.status] : k ? STATUS_STYLE[k.source !== "manual" ? "airbnb" : "blocked"] : null;
                  const startsHere = b ? b.checkIn === d || d === p.days[0] : false;
                  const lastNight = b ? addDays(b.checkOut, -1) === d : false;
                  const movable = b && b.status !== "cancelled" && b.status !== "checked_out";
                  const preview = drag && drag.moved && drag.slug === r.slug && drag.checkIn <= d && drag.checkOut > d;
                  const ghost = drag && drag.moved && b && b.id === drag.b.id;
                  return (
                    <td key={d} className="border-t border-stone-100 p-0.5" data-day={d} data-slug={r.slug}>
                      <button
                        type="button"
                        onClick={() => !suppressClick.current && p.onSelect(d)}
                        onPointerDown={b && movable ? (e) => start(e, b, d, "move") : undefined}
                        title={b ? `${b.guestName} · ${pretty(b.checkIn)}–${pretty(b.checkOut)}${movable ? " · drag to move" : ""}` : k ? (k.source !== "manual" ? BLOCK_SOURCE_LABEL[k.source] : `Blocked${k.reason ? ": " + k.reason : ""}`) : "Free"}
                        style={movable ? { touchAction: "none" } : undefined}
                        className={`relative h-7 w-full overflow-hidden whitespace-nowrap rounded px-0.5 text-left text-[10px] ${
                          preview ? "bg-clay-soft text-clay-dark ring-2 ring-clay" : style ? style.chip + " ring-1" : "bg-stone-50 hover:bg-stone-100"
                        } ${ghost && !preview ? "opacity-40" : ""} ${movable ? (drag ? "cursor-grabbing" : "cursor-grab") : ""}`}
                      >
                        {preview && drag.checkIn === d ? drag.b.guestName.split(" ")[0] : startsHere && b && !ghost ? b.guestName.split(" ")[0] : ""}
                        {b && movable && lastNight && !drag && (
                          <span
                            role="presentation"
                            onPointerDown={(e) => start(e, b, d, "end")}
                            className="absolute inset-y-1 right-0 w-1.5 cursor-ew-resize rounded-full bg-current opacity-40 hover:opacity-80"
                          />
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pending && <p className="mt-2 text-xs text-stone-500">Moving…</p>}
      <ErrorNote error={error} />
    </div>
  );
}
