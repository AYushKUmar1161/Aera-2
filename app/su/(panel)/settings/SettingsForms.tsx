"use client";

import Image from "next/image";
import { useState } from "react";
import { HardDriveDownload, Plus, RefreshCw, Trash2 } from "lucide-react";
import { backupNowAction, changePasswordAction, saveBusinessAction, savePriceRulesAction, savePropertyAction, saveTemplatesAction, syncCalendarAction } from "@/app/su/actions";
import { quoteStay } from "@/lib/pricing";
import { TEMPLATE_VARIABLES } from "@/lib/whatsapp";
import { ErrorNote, useAction } from "@/components/su/client";
import { TEMPLATE_LABELS, type BusinessSettings, type MessageTemplates, type PropertyInfo, type TemplateKey } from "@/lib/types";

export function BusinessForm({ initial }: { initial: BusinessSettings }) {
  const [form, setForm] = useState({ ...initial, defaultGst: String(initial.defaultGst), nextInvoiceNumber: String(initial.nextInvoiceNumber) });
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const field = (k: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`biz-${k}`}>{label}</label>
      <input id={`biz-${k}`} className="field" value={form[k] as string} onChange={(e) => { setSaved(false); setForm({ ...form, [k]: e.target.value }); }} {...props} />
    </div>
  );
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => saveBusinessAction({ ...form, defaultGst: Number(form.defaultGst), nextInvoiceNumber: Number(form.nextInvoiceNumber) }), () => setSaved(true)); }}>
      {field("name", "Brand name", { required: true, maxLength: 80 })}
      {field("legalName", "Legal name (e.g. LLP)", { maxLength: 120 })}
      <div className="sm:col-span-2">{field("address", "Address", { maxLength: 300 })}</div>
      {field("phone", "Phone", { maxLength: 30 })}
      {field("email", "Email", { type: "email", maxLength: 120 })}
      {field("gstin", "GSTIN", { maxLength: 20 })}
      {field("defaultGst", "Default GST % for invoices", { type: "number", min: 0, max: 28, step: "any" })}
      {field("invoicePrefix", "Invoice number prefix", { maxLength: 12 })}
      {field("nextInvoiceNumber", "Next invoice number", { type: "number", min: 1 })}
      <div className="flex items-center justify-end gap-3 sm:col-span-2">
        <div className="mr-auto"><ErrorNote error={error} />{saved && <p role="status" className="text-sm text-emerald-700">Saved.</p>}</div>
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save details"}</button>
      </div>
    </form>
  );
}

export function PropertyCard({ p, feed, feedIsLocal }: { p: PropertyInfo; feed: string; feedIsLocal: boolean }) {
  const [price, setPrice] = useState(String(p.pricePerNight));
  const [active, setActive] = useState(p.active);
  const [icalUrl, setIcalUrl] = useState(p.icalUrl);
  const [bookingIcalUrl, setBookingIcalUrl] = useState(p.bookingIcalUrl);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = useAction();
  const sync = useAction();
  return (
    <section className="card overflow-hidden">
      <div className="flex gap-4 p-4">
        {p.image && <Image src={p.image} alt="" width={96} height={96} className="h-24 w-24 flex-shrink-0 rounded-xl object-cover" />}
        <div className="min-w-0">
          <h3 className="font-serif text-xl font-semibold text-stone-900">{p.name}</h3>
          <p className="text-sm text-stone-500">{p.city} · {p.bedrooms} bedroom{p.bedrooms === 1 ? "" : "s"} · up to {p.guests} guests</p>
          <p className="text-xs text-stone-400">Standard price on the website content: ₹{p.basePrice.toLocaleString("en-IN")}/night</p>
        </div>
      </div>
      <form
        className="grid gap-3 border-t border-stone-100 p-4 sm:grid-cols-2"
        onSubmit={(e) => { e.preventDefault(); setSaved(false); save.run(() => savePropertyAction(p.slug, { pricePerNight: Number(price), active, icalUrl, bookingIcalUrl }), () => setSaved(true)); }}
      >
        <div>
          <label className="label" htmlFor={`price-${p.slug}`}>Price per night (₹)</label>
          <input id={`price-${p.slug}`} type="number" min={0} className="field" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-stone-700">
          <input type="checkbox" className="h-4 w-4 accent-brand" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Taking bookings (shown on the website)
        </label>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`ical-${p.slug}`}>Airbnb calendar link (.ics, optional)</label>
          <input id={`ical-${p.slug}`} type="url" className="field" placeholder="https://www.airbnb.co.in/calendar/ical/….ics" value={icalUrl} onChange={(e) => setIcalUrl(e.target.value)} />
          <p className="mt-1 text-xs text-stone-400">In Airbnb: Calendar → Availability → Connect calendars → Export calendar.</p>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`bcal-${p.slug}`}>Booking.com calendar link (.ics, optional)</label>
          <input id={`bcal-${p.slug}`} type="url" className="field" placeholder="https://admin.booking.com/hotel/hoteladmin/ical.html?t=…" value={bookingIcalUrl} onChange={(e) => setBookingIcalUrl(e.target.value)} />
          <p className="mt-1 text-xs text-stone-400">
            In Booking.com: Rates &amp; availability → Sync calendars → Export. Syncing marks those dates as taken here.
            {p.lastSyncAt && <> Last sync {new Date(p.lastSyncAt).toLocaleString("en-IN")}: {p.lastSyncResult}.</>}
          </p>
        </div>
        <div className="rounded-2xl bg-stone-50 p-3 sm:col-span-2">
          <p className="label !mb-0.5">Your calendar link (give this to Airbnb and Booking.com)</p>
          <p className="text-xs text-stone-500">They import it to block the dates booked here. It shows only &quot;Not available&quot;, never guest names.</p>
          <div className="mt-2 flex gap-2">
            <input readOnly className="field font-mono text-[11px]" value={feed} onFocus={(e) => e.currentTarget.select()} aria-label={`Calendar link for ${p.name}`} />
            <button type="button" className="btn-ghost flex-shrink-0" onClick={async () => { try { await navigator.clipboard.writeText(feed); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy"}</button>
          </div>
          {feedIsLocal && <p className="mt-1.5 text-xs text-amber-800">This link points to this computer, so Airbnb and Booking.com can't reach it yet. It starts working once the site is online and NEXT_PUBLIC_SITE_URL is set to its address.</p>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
          <div className="mr-auto space-y-1">
            <ErrorNote error={save.error ?? sync.error} />
            {saved && <p role="status" className="text-sm text-emerald-700">Saved.</p>}
            {sync.message && <p role="status" className="text-sm text-emerald-700">{sync.message}.</p>}
          </div>
          <button type="button" className="btn-ghost" disabled={sync.pending || !(p.icalUrl || p.bookingIcalUrl)} title={p.icalUrl || p.bookingIcalUrl ? "Fetch the Airbnb / Booking.com calendars now" : "Save a calendar link first"}
            onClick={() => sync.run(() => syncCalendarAction(p.slug))}>
            <RefreshCw className={`h-4 w-4 ${sync.pending ? "animate-spin" : ""}`} aria-hidden /> Sync now
          </button>
          <button className="btn-primary" disabled={save.pending}>{save.pending ? "Saving…" : "Save"}</button>
        </div>
      </form>
      <PriceRules p={p} />
    </section>
  );
}

const plusDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

function PriceRules({ p }: { p: PropertyInfo }) {
  const [weekend, setWeekend] = useState(p.pricing.weekendPrice ? String(p.pricing.weekendPrice) : "");
  const [seasons, setSeasons] = useState(p.pricing.seasons.map((x) => ({ ...x, price: String(x.price) })));
  const [longStay, setLongStay] = useState(p.pricing.longStay.map((x) => ({ minNights: String(x.minNights), percent: String(x.percent) })));
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const touch = () => setSaved(false);
  // Example: a week starting next Friday, with the rules as typed.
  const start = (() => { let d = todayIso(); while (new Date(d + "T00:00:00Z").getUTCDay() !== 5) d = plusDays(d, 1); return d; })();
  const example = quoteStay(
    {
      base: p.pricePerNight,
      weekendPrice: Number(weekend) || 0,
      seasons: seasons.filter((x) => x.start && x.end && Number(x.price) > 0).map((x) => ({ ...x, price: Number(x.price) })),
      longStay: longStay.map((x) => ({ minNights: Number(x.minNights), percent: Number(x.percent) })).filter((x) => x.minNights > 0 && x.percent > 0),
    },
    start,
    plusDays(start, 7),
  );
  return (
    <details className="border-t border-stone-100">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-brand">
        Price rules{(p.pricing.weekendPrice || p.pricing.seasons.length || p.pricing.longStay.length) ? ` · ${[p.pricing.weekendPrice ? "weekend" : "", p.pricing.seasons.length ? `${p.pricing.seasons.length} special` : "", p.pricing.longStay.length ? "long-stay" : ""].filter(Boolean).join(", ")}` : ": weekend, festival and long-stay prices"}
      </summary>
      <form className="space-y-4 px-4 pb-4"
        onSubmit={(e) => { e.preventDefault(); setSaved(false); run(() => savePriceRulesAction(p.slug, { weekendPrice: Number(weekend) || 0, seasons, longStay }), () => setSaved(true)); }}>
        <div className="max-w-xs">
          <label className="label" htmlFor={`wk-${p.slug}`}>Weekend price per night (Fri and Sat nights, ₹)</label>
          <input id={`wk-${p.slug}`} type="number" min={0} className="field" placeholder={`Same as standard (₹${p.pricePerNight.toLocaleString("en-IN")})`} value={weekend} onChange={(e) => { touch(); setWeekend(e.target.value); }} />
        </div>

        <div>
          <p className="label">Special dates (festivals, peak season)</p>
          <div className="space-y-2">
            {seasons.map((x, i) => (
              <div key={i} className="space-y-2 rounded-xl border border-stone-100 p-2">
                <div className="flex gap-2">
                  <input aria-label="Name" className="field min-w-0 flex-1" placeholder="Diwali" value={x.name} maxLength={60} onChange={(e) => { touch(); setSeasons(seasons.map((y, j) => (j === i ? { ...y, name: e.target.value } : y))); }} />
                  <input aria-label="Price per night" type="number" min={1} className="field w-28" placeholder="₹/night" value={x.price} onChange={(e) => { touch(); setSeasons(seasons.map((y, j) => (j === i ? { ...y, price: e.target.value } : y))); }} />
                  <button type="button" className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-700" aria-label="Remove" onClick={() => { touch(); setSeasons(seasons.filter((_, j) => j !== i)); }}><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-stone-500">First night
                    <input aria-label="First night" type="date" className="field mt-0.5" value={x.start} onChange={(e) => { touch(); setSeasons(seasons.map((y, j) => (j === i ? { ...y, start: e.target.value, end: y.end && y.end >= e.target.value ? y.end : e.target.value } : y))); }} />
                  </label>
                  <label className="text-[11px] text-stone-500">Last night
                    <input aria-label="Last night" type="date" className="field mt-0.5" value={x.end} min={x.start || undefined} onChange={(e) => { touch(); setSeasons(seasons.map((y, j) => (j === i ? { ...y, end: e.target.value } : y))); }} />
                  </label>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline" onClick={() => { touch(); setSeasons([...seasons, { name: "", start: "", end: "", price: "" }]); }}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> Add special dates
          </button>
        </div>

        <div>
          <p className="label">Long-stay discounts</p>
          <div className="space-y-2">
            {longStay.map((x, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
                <input aria-label="Minimum nights" type="number" min={2} className="field w-16" value={x.minNights} onChange={(e) => { touch(); setLongStay(longStay.map((y, j) => (j === i ? { ...y, minNights: e.target.value } : y))); }} />
                nights or more get
                <input aria-label="Discount percent" type="number" min={1} max={75} step="any" className="field w-16" value={x.percent} onChange={(e) => { touch(); setLongStay(longStay.map((y, j) => (j === i ? { ...y, percent: e.target.value } : y))); }} />
                % off
                <button type="button" className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-700" aria-label="Remove" onClick={() => { touch(); setLongStay(longStay.filter((_, j) => j !== i)); }}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline" onClick={() => { touch(); setLongStay([...longStay, { minNights: longStay.length ? "28" : "7", percent: longStay.length ? "20" : "10" }]); }}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> Add discount
          </button>
        </div>

        <p className="rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">
          Example: 7 nights from Fri {start.slice(8)}/{start.slice(5, 7)} = ₹{example.subtotal.toLocaleString("en-IN")}
          {example.discount ? ` − ${example.discountPercent}% = ₹${example.total.toLocaleString("en-IN")}` : ""}. Applies to the website and new bookings; existing bookings keep their price.
        </p>
        <div className="flex items-center justify-end gap-3">
          <div className="mr-auto"><ErrorNote error={error} />{saved && <p role="status" className="text-sm text-emerald-700">Saved.</p>}</div>
          <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save price rules"}</button>
        </div>
      </form>
    </details>
  );
}

export function PasswordForm({ source, changedAt }: { source: "settings" | "env"; changedAt?: string }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const { pending, error, message, run } = useAction();
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => changePasswordAction(form), () => setForm({ current: "", next: "", confirm: "" })); }}>
      <p className="text-xs text-stone-500">
        {source === "settings" ? `Changed here on ${new Date(changedAt!).toLocaleDateString("en-IN")}.` : "Currently the SU_PASSWORD line in .env.local."} Changing it signs out every other device.
      </p>
      <div>
        <label className="label" htmlFor="pw-cur">Current password</label>
        <input id="pw-cur" type="password" autoComplete="current-password" className="field" value={form.current} required onChange={(e) => setForm({ ...form, current: e.target.value })} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="pw-new">New password (10+ characters)</label>
          <input id="pw-new" type="password" autoComplete="new-password" minLength={10} className="field" value={form.next} required onChange={(e) => setForm({ ...form, next: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="pw-conf">Type it again</label>
          <input id="pw-conf" type="password" autoComplete="new-password" minLength={10} className="field" value={form.confirm} required onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        </div>
      </div>
      <div className="flex items-center justify-end gap-3">
        <div className="mr-auto"><ErrorNote error={error} />{message && <p role="status" className="text-sm text-emerald-700">{message}</p>}</div>
        <button className="btn-primary" disabled={pending}>{pending ? "Changing…" : "Change password"}</button>
      </div>
      <p className="text-[11px] text-stone-400">Forgot it? Add <code>SU_PASSWORD_RESET=1</code> to .env.local and restart: the SU_PASSWORD line works again. Remove the line afterwards and set a new password here.</p>
    </form>
  );
}

export function BackupNow() {
  const { pending, error, message, run } = useAction();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" className="btn-ghost" disabled={pending} onClick={() => run(() => backupNowAction())}>
        <HardDriveDownload className="h-4 w-4" aria-hidden /> {pending ? "Saving…" : "Back up now"}
      </button>
      <ErrorNote error={error} />
      {message && <span role="status" className="text-sm text-emerald-700">{message}</span>}
    </span>
  );
}

export function TemplatesForm({ initial }: { initial: MessageTemplates }) {
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setSaved(false); run(() => saveTemplatesAction(form), () => setSaved(true)); }}>
      <p className="text-xs text-stone-500">Words in curly brackets are filled in for each guest: {TEMPLATE_VARIABLES}. Clear a box to get the original text back.</p>
      {(Object.keys(TEMPLATE_LABELS) as TemplateKey[]).map((k) => (
        <div key={k}>
          <label className="label" htmlFor={`tpl-${k}`}>{TEMPLATE_LABELS[k]}</label>
          <textarea id={`tpl-${k}`} rows={3} className="field" maxLength={1500} value={form[k]} onChange={(e) => { setSaved(false); setForm({ ...form, [k]: e.target.value }); }} />
        </div>
      ))}
      <div className="flex items-center justify-end gap-3">
        <div className="mr-auto"><ErrorNote error={error} />{saved && <p role="status" className="text-sm text-emerald-700">Saved.</p>}</div>
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save messages"}</button>
      </div>
    </form>
  );
}
