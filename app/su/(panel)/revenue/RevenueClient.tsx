"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { createIncomeAction, deleteIncomeAction } from "@/app/su/actions";
import { PaymentsModal } from "@/components/su/BookingTools";
import type { Booking } from "@/lib/types";
import { ActionButton, ErrorNote, Modal, useAction } from "@/components/su/client";

const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export function PayButton({ booking }: { booking: Booking }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="font-medium text-amber-700 underline decoration-dotted hover:text-amber-900" onClick={() => setOpen(true)} title="Record a payment">{money(booking.amount - booking.amountPaid)}</button>
      {open && <PaymentsModal booking={booking} onClose={() => setOpen(false)} />}
    </>
  );
}

type Row = { id: string; date: string; amount: number; description: string; property: string };

export function IncomePanel({ rows, properties }: { rows: Row[]; properties: { slug: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ date: todayIso(), amount: "", description: "", propertySlug: "general" });
  const { pending, error, run } = useAction();
  return (
    <section className="card mt-4 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-serif text-lg font-semibold text-stone-900">Other income</h2>
          <p className="text-xs text-stone-400">Money that is not a room booking: extra services, damages, event fees…</p>
        </div>
        <button className="btn-ghost" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden /> Add</button>
      </div>
      {rows.length ? (
        <ul className="divide-y divide-stone-50">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate text-stone-900">{r.description}</p>
                <p className="text-xs text-stone-400">{r.date} · {r.property}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-medium">{money(r.amount)}</span>
                <ActionButton className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Delete" label={<Trash2 className="h-4 w-4" aria-label="Delete" />} confirm="Move this income entry to the trash?" action={() => deleteIncomeAction(r.id)} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-stone-400">None in this period.</p>
      )}
      {open && (
        <Modal title="Add other income" onClose={() => setOpen(false)}>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => createIncomeAction(form), () => { setOpen(false); setForm({ ...form, amount: "", description: "" }); }); }}>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="inc-d">What is it for?</label>
              <input id="inc-d" className="field" value={form.description} maxLength={160} required onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="inc-a">Amount (₹)</label>
              <input id="inc-a" type="number" min={1} className="field" value={form.amount} required onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="inc-date">Date</label>
              <input id="inc-date" type="date" className="field" value={form.date} required onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="inc-p">Property</label>
              <select id="inc-p" className="field" value={form.propertySlug} onChange={(e) => setForm({ ...form, propertySlug: e.target.value })}>
                <option value="general">General (not one property)</option>
                {properties.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </div>
            <div className="space-y-3 sm:col-span-2">
              <ErrorNote error={error} />
              <div className="flex justify-end gap-2">
                <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
                <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Add income"}</button>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
