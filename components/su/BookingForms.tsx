"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarPlus, Lock, Plus, StickyNote } from "lucide-react";
import { checkGuestAction, createBlockAction, saveBookingAction, type ActionResult } from "@/app/su/actions";
import { quoteStay } from "@/lib/pricing";
import { BOOKING_STATUSES, PAYMENT_METHODS, SOURCES, SOURCE_LABELS, type Booking } from "@/lib/types";
import { ErrorNote, Modal, useAction } from "./client";

import type { PropertyOption } from "@/lib/options";
export type { PropertyOption };

type GuestFlag = { blacklisted: boolean; reason: string; notes: string } | null;

function nights(a: string, b: string) {
  if (!a || !b) return 0;
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

function plusDays(d: string, n: number) {
  return new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
}

export function BookingForm({
  properties, booking, defaults, onClose, onDelete,
}: { properties: PropertyOption[]; booking?: Booking; defaults?: { propertySlug?: string; checkIn?: string }; onClose: () => void; onDelete?: () => Promise<ActionResult> }) {
  const first = defaults?.propertySlug && defaults.propertySlug !== "all" ? defaults.propertySlug : properties[0]?.slug ?? "";
  const startDate = booking?.checkIn ?? defaults?.checkIn ?? "";
  const [form, setForm] = useState({
    propertySlug: booking?.propertySlug ?? first,
    guestName: booking?.guestName ?? "",
    phone: booking?.phone ?? "",
    email: booking?.email ?? "",
    guests: String(booking?.guests ?? 2),
    checkIn: startDate,
    checkOut: booking?.checkOut ?? (startDate ? plusDays(startDate, 1) : ""),
    amount: booking ? String(booking.amount) : "",
    amountPaid: "0",
    paymentMethod: "UPI",
    source: booking?.source ?? "direct",
    status: booking?.status ?? "confirmed",
    notes: booking?.notes ?? "",
  });
  const [amountTouched, setAmountTouched] = useState(Boolean(booking));
  const [flag, setFlag] = useState<GuestFlag>(null);
  const checkGuest = () => {
    if (!form.phone && !form.email) return setFlag(null);
    checkGuestAction(form.phone, form.email, form.guestName).then(setFlag).catch(() => setFlag(null));
  };
  const { pending, error, run } = useAction();
  const property = properties.find((p) => p.slug === form.propertySlug);
  const n = nights(form.checkIn, form.checkOut);
  const quote = property && n > 0 ? quoteStay(property.pricing, form.checkIn, form.checkOut) : null;
  const suggested = quote?.total ?? 0;
  const breakdown = quote && (quote.groups.length > 1 || quote.discount > 0)
    ? [...quote.groups.map((g) => `${g.count} × ₹${g.price.toLocaleString("en-IN")} ${g.label.toLowerCase()}`), ...(quote.discount ? [`${quote.discountPercent}% long-stay discount`] : [])].join(" · ")
    : "";
  const amount = amountTouched ? form.amount : suggested ? String(suggested) : "";
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal title={booking ? "Edit booking" : "New booking"} onClose={onClose} wide>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveBookingAction(booking?.id ?? null, { ...form, amount }), onClose);
        }}
      >
        <div className="sm:col-span-2">
          <label className="label" htmlFor="b-prop">Property</label>
          <select id="b-prop" className="field" value={form.propertySlug} onChange={set("propertySlug")} required>
            {properties.map((p) => (
              <option key={p.slug} value={p.slug}>{p.name} · from ₹{p.pricePerNight.toLocaleString("en-IN")}/night · up to {p.guests} guests</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="b-name">Guest name</label>
          <input id="b-name" className="field" value={form.guestName} onChange={set("guestName")} required maxLength={80} />
        </div>
        <div>
          <label className="label" htmlFor="b-phone">Phone</label>
          <input id="b-phone" className="field" value={form.phone} onChange={set("phone")} onBlur={checkGuest} inputMode="tel" maxLength={30} />
        </div>
        <div>
          <label className="label" htmlFor="b-in">Check-in</label>
          <input id="b-in" type="date" className="field" value={form.checkIn} required
            onChange={(e) => {
              const v = e.target.value;
              setForm((f) => ({ ...f, checkIn: v, checkOut: !f.checkOut || f.checkOut <= v ? (v ? plusDays(v, 1) : "") : f.checkOut }));
            }} />
        </div>
        <div>
          <label className="label" htmlFor="b-out">Check-out</label>
          <input id="b-out" type="date" className="field" value={form.checkOut} min={form.checkIn ? plusDays(form.checkIn, 1) : undefined} onChange={set("checkOut")} required />
        </div>
        <div>
          <label className="label" htmlFor="b-guests">Guests</label>
          <input id="b-guests" type="number" min={1} max={50} className="field" value={form.guests} onChange={set("guests")} />
        </div>
        <div>
          <label className="label" htmlFor="b-email">Email (optional)</label>
          <input id="b-email" type="email" className="field" value={form.email} onChange={set("email")} onBlur={checkGuest} maxLength={120} />
        </div>
        {flag?.blacklisted && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />
            <span><strong>This guest is on your blacklist.</strong> {flag.reason}</span>
          </p>
        )}
        {flag && !flag.blacklisted && flag.notes && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 sm:col-span-2">
            <StickyNote className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />
            <span><strong>Your notes on this guest:</strong> {flag.notes}</span>
          </p>
        )}
        <div>
          <label className="label" htmlFor="b-amount">Total amount (₹){n > 0 && <span className="text-stone-400"> · {n} night{n === 1 ? "" : "s"}</span>}</label>
          <input id="b-amount" type="number" min={0} className="field" value={amount}
            onChange={(e) => { setAmountTouched(true); setForm((f) => ({ ...f, amount: e.target.value })); }} />
          {amountTouched && suggested > 0 && Number(amount) !== suggested && (
            <button type="button" className="mt-1 text-xs text-brand underline" onClick={() => { setAmountTouched(false); }}>
              Use the price from your price rules: ₹{suggested.toLocaleString("en-IN")}
            </button>
          )}
          {breakdown && !amountTouched && <p className="mt-1 text-[11px] text-stone-500">{breakdown}</p>}
        </div>
        {booking ? (
          <div>
            <p className="label">Paid so far</p>
            <p className="rounded-xl bg-stone-50 px-3 py-2 text-sm text-stone-700">₹{booking.amountPaid.toLocaleString("en-IN")} <span className="text-xs text-stone-500">· add or refund with Payments</span></p>
          </div>
        ) : (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <div>
              <label className="label" htmlFor="b-paid">Advance paid (₹)</label>
              <input id="b-paid" type="number" min={0} className="field" value={form.amountPaid} onChange={set("amountPaid")} />
            </div>
            <div>
              <label className="label" htmlFor="b-method">By</label>
              <select id="b-method" className="field w-auto" value={form.paymentMethod} onChange={set("paymentMethod")}>
                {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
          </div>
        )}
        <div>
          <label className="label" htmlFor="b-source">Booked through</label>
          <select id="b-source" className="field" value={form.source} onChange={set("source")}>
            {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABELS[s]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="b-status">Status</label>
          <select id="b-status" className="field" value={form.status} onChange={set("status")}>
            {BOOKING_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="b-notes">Notes</label>
          <textarea id="b-notes" rows={2} className="field" value={form.notes} onChange={set("notes")} maxLength={1000} />
        </div>
        <div className="space-y-3 sm:col-span-2">
          <ErrorNote error={error} />
          <div className="flex flex-wrap justify-end gap-2">
            {onDelete && booking && (
              <button type="button" className="btn-danger mr-auto" disabled={pending}
                onClick={() => window.confirm(`Move ${booking.guestName}'s booking to the trash? You can restore it for 30 days. Use Cancel on the booking instead if you want to keep a record.`) && run(onDelete, onClose)}>
                Delete
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
            <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : booking ? "Save changes" : "Add booking"}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function BlockForm({ properties, defaults, onClose }: { properties: PropertyOption[]; defaults?: { propertySlug?: string; start?: string }; onClose: () => void }) {
  const first = defaults?.propertySlug && defaults.propertySlug !== "all" ? defaults.propertySlug : properties[0]?.slug ?? "";
  const [form, setForm] = useState({ propertySlug: first, start: defaults?.start ?? "", end: defaults?.start ?? "", reason: "" });
  const { pending, error, run } = useAction();
  const count = useMemo(() => (form.start && form.end ? nights(form.start, form.end) + 1 : 0), [form.start, form.end]);
  return (
    <Modal title="Block dates" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createBlockAction(form), onClose);
        }}
      >
        <div>
          <label className="label" htmlFor="k-prop">Property</label>
          <select id="k-prop" className="field" value={form.propertySlug} onChange={(e) => setForm({ ...form, propertySlug: e.target.value })}>
            {properties.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="k-start">First night</label>
            <input id="k-start" type="date" className="field" value={form.start} required
              onChange={(e) => setForm((f) => ({ ...f, start: e.target.value, end: !f.end || f.end < e.target.value ? e.target.value : f.end }))} />
          </div>
          <div>
            <label className="label" htmlFor="k-end">Last night</label>
            <input id="k-end" type="date" className="field" value={form.end} min={form.start || undefined} required onChange={(e) => setForm({ ...form, end: e.target.value })} />
          </div>
        </div>
        {count > 0 && <p className="text-xs text-stone-500">{count} night{count === 1 ? "" : "s"} will be closed for guests.</p>}
        <div>
          <label className="label" htmlFor="k-reason">Reason (optional)</label>
          <input id="k-reason" className="field" value={form.reason} maxLength={200} placeholder="Maintenance, owner stay…" onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </div>
        <ErrorNote error={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Block dates"}</button>
        </div>
      </form>
    </Modal>
  );
}

/** "New booking" and "Block dates" buttons that open the forms. */
export function CalendarButtons({ properties, defaults }: { properties: PropertyOption[]; defaults?: { propertySlug?: string } }) {
  const [open, setOpen] = useState<"booking" | "block" | null>(null);
  return (
    <>
      <button className="btn-ghost" onClick={() => setOpen("block")}><Lock className="h-4 w-4" aria-hidden /> Block dates</button>
      <button className="btn-primary" onClick={() => setOpen("booking")}><Plus className="h-4 w-4" aria-hidden /> New booking</button>
      {open === "booking" && <BookingForm properties={properties} defaults={defaults} onClose={() => setOpen(null)} />}
      {open === "block" && <BlockForm properties={properties} defaults={defaults} onClose={() => setOpen(null)} />}
    </>
  );
}

export function NewBookingButton({ properties, label = "New booking" }: { properties: PropertyOption[]; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}><CalendarPlus className="h-4 w-4" aria-hidden /> {label}</button>
      {open && <BookingForm properties={properties} onClose={() => setOpen(false)} />}
    </>
  );
}
