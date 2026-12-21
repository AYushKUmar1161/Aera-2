"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createInvoiceAction } from "@/app/su/actions";
import { ErrorNote, useAction } from "@/components/su/client";

type BookingOption = { id: string; label: string; name: string; phone: string; email: string; line: string; nights: number; rate: number; paid: number };
type Item = { description: string; qty: string; rate: string };

const money = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const plus = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

export default function InvoiceForm({ bookings, defaultGst, today, preselect }: { bookings: BookingOption[]; defaultGst: number; today: string; preselect?: string }) {
  const router = useRouter();
  const [bookingId, setBookingId] = useState("");
  const [billTo, setBillTo] = useState({ name: "", phone: "", email: "", address: "" });
  const [items, setItems] = useState<Item[]>([{ description: "", qty: "1", rate: "" }]);
  const [gst, setGst] = useState(String(defaultGst));
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(plus(today, 7));
  const [notes, setNotes] = useState("");
  const { pending, error, run } = useAction();

  function choose(id: string) {
    setBookingId(id);
    const b = bookings.find((x) => x.id === id);
    if (!b) return;
    setBillTo({ name: b.name, phone: b.phone, email: b.email, address: "" });
    setItems([{ description: b.line, qty: String(b.nights || 1), rate: String(b.rate) }]);
    if (b.paid > 0) setNotes(`Advance received: ₹${b.paid.toLocaleString("en-IN")}.`);
  }
  useEffect(() => {
    if (preselect) choose(preselect);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselect]);

  const subtotal = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
  const tax = Math.round(subtotal * (Number(gst) || 0)) / 100;
  const setItem = (idx: number, k: keyof Item, v: string) => setItems(items.map((it, i) => (i === idx ? { ...it, [k]: v } : it)));

  return (
    <form
      className="card space-y-5 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => createInvoiceAction({ bookingId: bookingId || undefined, billTo, items, gstPercent: gst, issueDate, dueDate, notes }),
          (r) => router.push(`/su/invoices/${r.id}`),
        );
      }}
    >
      <div>
        <label className="label" htmlFor="inv-b">Start from a booking (optional)</label>
        <select id="inv-b" className="field" value={bookingId} onChange={(e) => choose(e.target.value)}>
          <option value="">— Blank invoice —</option>
          {bookings.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        </select>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-stone-900">Bill to</legend>
        <div><label className="label" htmlFor="inv-n">Name</label><input id="inv-n" className="field" required maxLength={120} value={billTo.name} onChange={(e) => setBillTo({ ...billTo, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="inv-p">Phone</label><input id="inv-p" className="field" maxLength={30} value={billTo.phone} onChange={(e) => setBillTo({ ...billTo, phone: e.target.value })} /></div>
        <div><label className="label" htmlFor="inv-e">Email</label><input id="inv-e" type="email" className="field" maxLength={120} value={billTo.email} onChange={(e) => setBillTo({ ...billTo, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="inv-a">Address / GSTIN</label><input id="inv-a" className="field" maxLength={300} value={billTo.address} onChange={(e) => setBillTo({ ...billTo, address: e.target.value })} /></div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-stone-900">Lines</legend>
        <div className="space-y-2">
          {items.map((it, idx) => (
            <div key={idx} className="grid grid-cols-[1fr_70px_110px_32px] items-end gap-2">
              <div><label className="label" htmlFor={`d${idx}`}>Description</label><input id={`d${idx}`} className="field" maxLength={200} value={it.description} onChange={(e) => setItem(idx, "description", e.target.value)} /></div>
              <div><label className="label" htmlFor={`q${idx}`}>Qty</label><input id={`q${idx}`} type="number" min={0} step="any" className="field" value={it.qty} onChange={(e) => setItem(idx, "qty", e.target.value)} /></div>
              <div><label className="label" htmlFor={`r${idx}`}>Rate (₹)</label><input id={`r${idx}`} type="number" min={0} step="any" className="field" value={it.rate} onChange={(e) => setItem(idx, "rate", e.target.value)} /></div>
              <button type="button" className="mb-1 rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30" disabled={items.length === 1} onClick={() => setItems(items.filter((_, i) => i !== idx))} aria-label="Remove line"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button type="button" className="btn-ghost mt-2 px-3 py-1.5 text-xs" onClick={() => setItems([...items, { description: "", qty: "1", rate: "" }])} disabled={items.length >= 30}><Plus className="h-3.5 w-3.5" aria-hidden /> Add line</button>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label" htmlFor="inv-g">GST %</label><input id="inv-g" type="number" min={0} max={28} step="any" className="field" value={gst} onChange={(e) => setGst(e.target.value)} /></div>
        <div><label className="label" htmlFor="inv-i">Issue date</label><input id="inv-i" type="date" className="field" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></div>
        <div><label className="label" htmlFor="inv-du">Due date</label><input id="inv-du" type="date" className="field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
      </div>
      <div><label className="label" htmlFor="inv-notes">Notes (shown on the invoice)</label><textarea id="inv-notes" rows={2} className="field" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-stone-100 pt-4">
        <dl className="text-sm">
          <div className="flex gap-6"><dt className="w-20 text-stone-500">Subtotal</dt><dd>{money(subtotal)}</dd></div>
          <div className="flex gap-6"><dt className="w-20 text-stone-500">GST</dt><dd>{money(tax)}</dd></div>
          <div className="flex gap-6 font-semibold"><dt className="w-20">Total</dt><dd>{money(Math.round((subtotal + tax) * 100) / 100)}</dd></div>
        </dl>
        <div className="flex flex-col items-end gap-2">
          <ErrorNote error={error} />
          <button className="btn-primary" disabled={pending}>{pending ? "Creating…" : "Create invoice"}</button>
        </div>
      </div>
    </form>
  );
}
