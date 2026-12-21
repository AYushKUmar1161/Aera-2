"use client";

import { useEffect, useRef, useState } from "react";
import { IdCard, IndianRupee, Link2, MessageCircle, Trash2 } from "lucide-react";
import { addPaymentAction, checkinLinkAction, checkPaymentLinkAction, createPaymentLinkAction, removePaymentAction, saveCheckinAction } from "@/app/su/actions";
import { ledgerOf, totalsOf } from "@/lib/ledger";
import { fillTemplate, suggestedTemplates, whatsappLink, type MessageContext } from "@/lib/whatsapp";
import { PAYMENT_KINDS, PAYMENT_METHODS, TEMPLATE_LABELS, type Booking, type MessageTemplates, type PaymentKind, type TemplateKey } from "@/lib/types";
import { ActionButton, ErrorNote, Modal, useAction } from "./client";
import { CheckinFields, EMPTY_CHECKIN, type CheckinForm } from "./CheckinFields";

const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const KIND_STYLE: Record<PaymentKind, string> = {
  payment: "text-emerald-700",
  refund: "text-red-700",
  deposit: "text-sky-700",
  deposit_return: "text-stone-600",
};

/** Every payment, refund and deposit for one booking, and a form to add one. */
/** Razorpay payment links: make one for what is due, send it, and check whether it was paid. */
function PaymentLinks({ booking, due }: { booking: Booking; due: number }) {
  const [amount, setAmount] = useState(String(due || ""));
  const [made, setMade] = useState<string | null>(null);
  const make = useAction();
  const check = useAction();
  const links = booking.paymentLinks ?? [];
  const first = booking.guestName.split(" ")[0];
  const send = (url: string, rupees: number) => whatsappLink(booking.phone, `Hi ${first}, here is the link to pay ${money(rupees)} for your stay: ${url}`);
  if (!due && !links.length) return null;
  return (
    <div className="mb-4 rounded-xl border border-stone-100 p-3">
      <p className="text-sm font-medium text-stone-900">Online payment link (Razorpay)</p>
      {links.length > 0 && (
        <ul className="mt-2 space-y-1.5 text-sm">
          {links.map((l) => {
            const wa = l.status !== "paid" ? send(l.url, l.amount) : null;
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{money(l.amount)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] ${l.status === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-600"}`}>{l.status}</span>
                <a href={l.url} target="_blank" rel="noreferrer" className="truncate text-xs text-clay hover:underline">{l.url}</a>
                <span className="ml-auto flex gap-1.5">
                  {wa && <a className="btn-ghost px-2 py-1 text-xs" href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}
                  {l.status !== "paid" && <button type="button" className="btn-ghost px-2 py-1 text-xs" disabled={check.pending} onClick={() => check.run(() => checkPaymentLinkAction(booking.id, l.id))}>Check status</button>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {check.message && <p role="status" className="mt-1 text-xs text-emerald-700">{check.message}</p>}
      <ErrorNote error={check.error} />
      {due > 0 && (
        <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setMade(null); make.run(() => createPaymentLinkAction(booking.id, Number(amount)), (r) => setMade(r.id ?? null)); }}>
          <label className="block w-32"><span className="label">Amount (₹)</span><input type="number" min={1} max={due} className="field" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <button className="btn-ghost" disabled={make.pending}>{make.pending ? "Making…" : "Make payment link"}</button>
        </form>
      )}
      {made && <p role="status" className="mt-1 text-xs text-emerald-700">{make.message} <a className="underline" href={made} target="_blank" rel="noreferrer">{made}</a></p>}
      <ErrorNote error={make.error} />
      <p className="mt-1.5 text-[11px] text-stone-400">When the guest pays, &quot;Check status&quot; (or Razorpay&apos;s webhook) adds the payment here by itself.</p>
    </div>
  );
}

export function PaymentsModal({ booking, onClose, startKind = "payment" }: { booking: Booking; onClose: () => void; startKind?: PaymentKind }) {
  const list = ledgerOf(booking);
  const t = totalsOf(list);
  const due = Math.max(0, booking.amount - t.amountPaid);
  const [form, setForm] = useState({ kind: startKind, amount: startKind === "payment" ? String(due || "") : "", method: "UPI", date: todayIso(), note: "" });
  const { pending, error, run } = useAction();
  const limit = form.kind === "payment" ? due : form.kind === "refund" ? t.amountPaid : form.kind === "deposit_return" ? t.depositHeld : undefined;
  return (
    <Modal title={`Payments · ${booking.guestName}`} onClose={onClose} wide>
      <div className="mb-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <div className="rounded-xl bg-stone-50 p-2"><p className="text-[11px] text-stone-500">Total</p><p className="font-semibold">{money(booking.amount)}</p></div>
        <div className="rounded-xl bg-emerald-50 p-2"><p className="text-[11px] text-stone-500">Received</p><p className="font-semibold text-emerald-700">{money(t.amountPaid)}</p></div>
        <div className="rounded-xl bg-amber-50 p-2"><p className="text-[11px] text-stone-500">Due</p><p className="font-semibold text-amber-700">{money(due)}</p></div>
        <div className="rounded-xl bg-sky-50 p-2"><p className="text-[11px] text-stone-500">Deposit held</p><p className="font-semibold text-sky-700">{money(t.depositHeld)}</p></div>
      </div>

      {list.length ? (
        <ul className="mb-4 divide-y divide-stone-100 rounded-xl border border-stone-100">
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${KIND_STYLE[p.kind]}`}>{PAYMENT_KINDS.find((k) => k.key === p.kind)?.label}</p>
                <p className="truncate text-xs text-stone-500">{p.date}{p.method ? ` · ${p.method}` : ""}{p.note ? ` · ${p.note}` : ""}</p>
              </div>
              <span className="font-medium">{p.kind === "refund" || p.kind === "deposit_return" ? "− " : ""}{money(p.amount)}</span>
              {p.id !== "opening" && (
                <ActionButton className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Remove this entry" label={<Trash2 className="h-4 w-4" aria-label="Remove entry" />}
                  confirm="Remove this entry? Use it only to fix a mistake." action={() => removePaymentAction(booking.id, p.id)} />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 rounded-xl border border-dashed border-stone-200 p-3 text-center text-sm text-stone-500">No payments yet.</p>
      )}

      <PaymentLinks booking={booking} due={due} />

      <form
        className="grid gap-3 rounded-xl bg-stone-50 p-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addPaymentAction(booking.id, { ...form, amount: Number(form.amount) }), onClose);
        }}
      >
        <div className="sm:col-span-2">
          <label className="label" htmlFor="pm-kind">What happened</label>
          <select id="pm-kind" className="field" value={form.kind}
            onChange={(e) => { const kind = e.target.value as PaymentKind; setForm({ ...form, kind, amount: kind === "payment" ? String(due || "") : kind === "deposit_return" ? String(t.depositHeld || "") : "" }); }}>
            {PAYMENT_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pm-amount">Amount (₹){limit !== undefined && <span className="text-stone-400"> · up to {money(limit)}</span>}</label>
          <input id="pm-amount" type="number" min={1} max={limit || undefined} className="field" value={form.amount} required onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="pm-method">Method</label>
          <select id="pm-method" className="field" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
            {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pm-date">Date</label>
          <input id="pm-date" type="date" className="field" value={form.date} required onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="pm-note">Note (optional)</label>
          <input id="pm-note" className="field" value={form.note} maxLength={200} placeholder="UPI ref 4321" onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <ErrorNote error={error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
            <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save entry"}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** Guest ID, arrival time and other check-in details; can also mark the booking checked in. */
export function CheckinModal({ booking, onClose, markCheckedIn }: { booking: Booking; onClose: () => void; markCheckedIn: boolean }) {
  const c = booking.checkinInfo as unknown as Record<string, string> | undefined;
  const [form, setForm] = useState<CheckinForm>(() => {
    const f: CheckinForm = { ...EMPTY_CHECKIN, guests: String(booking.guests) };
    for (const k of Object.keys(f)) if (c?.[k]) f[k] = String(c[k]);
    return f;
  });
  const { pending, error, run } = useAction();
  return (
    <Modal title={markCheckedIn ? `Check in ${booking.guestName}` : `Check-in details · ${booking.guestName}`} onClose={onClose} wide>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => saveCheckinAction(booking.id, { ...form, guests: Number(form.guests), markCheckedIn }), onClose); }}>
        {booking.checkinInfo?.submittedByGuest && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 sm:col-span-2">The guest filled these in themselves{booking.checkinInfo.submittedAt ? ` on ${new Date(booking.checkinInfo.submittedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}. Check the ID when they arrive.</p>
        )}
        <CheckinFields value={form} onChange={setForm} />
        <p className="text-[11px] text-stone-500 sm:col-span-2">ID details stay in this dashboard's database. They are listed in the Guest register for police verification.</p>
        <div className="space-y-2 sm:col-span-2">
          <ErrorNote error={error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
            <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : markCheckedIn ? "Check in" : "Save details"}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** A small menu of pre-written WhatsApp messages. It only opens WhatsApp; the owner presses Send. */
export function WhatsAppMenu({ booking, templates, ctx, today }: { booking: Booking; templates: MessageTemplates; ctx: MessageContext; today: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const keys = suggestedTemplates(booking, today);
  const others = (Object.keys(TEMPLATE_LABELS) as TemplateKey[]).filter((k) => !keys.includes(k));
  const hasPhone = Boolean(whatsappLink(booking.phone, "x"));
  return (
    <div className="relative" ref={box}>
      <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setOpen(!open)} aria-expanded={open} disabled={!hasPhone} title={hasPhone ? "Send a WhatsApp message" : "Add a phone number to message this guest"}>
        <MessageCircle className="h-3 w-3" aria-hidden /> WhatsApp
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-60 rounded-xl border border-stone-100 bg-white p-1 shadow-lg">
          {[...keys, ...others].map((k, i) => {
            const href = whatsappLink(booking.phone, fillTemplate(templates[k], booking, ctx));
            return (
              <a key={k} href={href ?? "#"} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}
                className={`block rounded-lg px-3 py-2 text-sm hover:bg-stone-50 ${i < keys.length ? "font-medium text-stone-900" : "text-stone-600"}`}>
                {TEMPLATE_LABELS[k]}
              </a>
            );
          })}
          <p className="px-3 pb-1 pt-1 text-[10px] text-stone-400">Opens WhatsApp with the text filled in. You press Send.</p>
        </div>
      )}
    </div>
  );
}

export function PaymentsButton({ booking, label }: { booking: Booking; label?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setOpen(true)}><IndianRupee className="h-3 w-3" aria-hidden /> {label ?? "Payments"}</button>
      {open && <PaymentsModal booking={booking} onClose={() => setOpen(false)} />}
    </>
  );
}

export function CheckinButton({ booking, mark }: { booking: Booking; mark: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setOpen(true)}><IdCard className="h-3 w-3" aria-hidden /> {mark ? "Check in" : "Guest ID"}</button>
      {open && <CheckinModal booking={booking} markCheckedIn={mark} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Make (or show) the guest's own online check-in link, to copy or send on WhatsApp. */
export function CheckinLinkButton({ booking }: { booking: Booking }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [local, setLocal] = useState(false);
  const [copied, setCopied] = useState(false);
  const { pending, error, run } = useAction();
  const first = booking.guestName.split(" ")[0];
  const wa = url ? whatsappLink(booking.phone, `Hi ${first}, please fill in your check-in details before you arrive (takes 2 minutes): ${url}`) : null;
  return (
    <>
      <button
        className="btn-ghost px-2 py-1 text-xs"
        onClick={() => {
          setOpen(true);
          run(() => checkinLinkAction(booking.id), (r) => {
            setUrl(r.id ?? null);
            setLocal(r.message === "local");
          });
        }}
      >
        <Link2 className="h-3 w-3" aria-hidden /> Check-in link
      </button>
      {open && (
        <Modal title={`Online check-in · ${booking.guestName}`} onClose={() => setOpen(false)}>
          <p className="text-sm text-stone-600">Send this link to the guest. They fill in their ID, address and arrival time themselves (and passport and visa if foreign). It shows here as soon as they send it.</p>
          {pending && <p className="mt-3 text-sm text-stone-500">Making the link…</p>}
          <ErrorNote error={error} />
          {url && (
            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                <input readOnly className="field font-mono text-[11px]" value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Check-in link" />
                <button type="button" className="btn-ghost flex-shrink-0" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy"}</button>
              </div>
              {local && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">This link points to this computer, so it only opens here for now. Guests can use it once the site is online and NEXT_PUBLIC_SITE_URL is set.</p>}
              <div className="flex flex-wrap gap-2">
                {wa && <a className="btn-primary" href={wa} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" aria-hidden /> Send on WhatsApp</a>}
                <a className="btn-ghost" href={url} target="_blank" rel="noreferrer">Open the form</a>
              </div>
              {booking.checkinInfo?.submittedByGuest && <p className="text-xs text-emerald-700">The guest has already sent their details.</p>}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
