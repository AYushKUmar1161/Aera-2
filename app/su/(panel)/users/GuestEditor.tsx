"use client";

import { useState } from "react";
import { saveGuestAction } from "@/app/su/actions";
import { ErrorNote, useAction } from "@/components/su/client";

export function GuestEditor({ guestKey, name, phone, initial }: { guestKey: string; name: string; phone: string; initial: { notes: string; blacklisted: boolean; reason: string } }) {
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const changed = form.notes !== initial.notes || form.blacklisted !== initial.blacklisted || form.reason !== initial.reason;
  return (
    <form className="mt-4 grid gap-3 rounded-xl bg-stone-50 p-3 sm:grid-cols-2"
      onSubmit={(e) => { e.preventDefault(); setSaved(false); run(() => saveGuestAction({ key: guestKey, name, phone, ...form }), () => setSaved(true)); }}>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`gn-${guestKey}`}>Your notes on this guest</label>
        <textarea id={`gn-${guestKey}`} rows={2} className="field" maxLength={2000} placeholder="Likes the top-floor room, vegetarian, travels with a dog…"
          value={form.notes} onChange={(e) => { setSaved(false); setForm({ ...form, notes: e.target.value }); }} />
      </div>
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input type="checkbox" className="h-4 w-4 accent-red-600" checked={form.blacklisted} onChange={(e) => { setSaved(false); setForm({ ...form, blacklisted: e.target.checked }); }} />
        Blacklist this guest
      </label>
      {form.blacklisted && (
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`gr-${guestKey}`}>Why? (shown as a warning on new bookings)</label>
          <input id={`gr-${guestKey}`} className="field" maxLength={300} required value={form.reason} placeholder="Damaged furniture in March 2026, didn't pay balance" onChange={(e) => { setSaved(false); setForm({ ...form, reason: e.target.value }); }} />
        </div>
      )}
      <div className="flex items-center justify-end gap-3 sm:col-span-2">
        <div className="mr-auto"><ErrorNote error={error} />{saved && <p role="status" className="text-sm text-emerald-700">Saved.</p>}</div>
        <button className="btn-primary px-3 py-1.5 text-xs" disabled={pending || !changed}>{pending ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
