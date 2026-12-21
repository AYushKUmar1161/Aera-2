"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { CheckinFields, EMPTY_CHECKIN, type CheckinForm } from "@/components/su/CheckinFields";
import { submitGuestCheckinAction } from "../actions";

export function GuestCheckinForm({ token, guests, initial }: { token: string; guests: number; initial: Record<string, string> }) {
  const [form, setForm] = useState<CheckinForm>(() => {
    const f: CheckinForm = { ...EMPTY_CHECKIN, guests: String(guests) };
    for (const k of Object.keys(f)) if (initial[k]) f[k] = String(initial[k]);
    return f;
  });
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState(Boolean(initial.submittedAt));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (done) {
    return (
      <div className="mt-6 rounded-2xl bg-emerald-50 p-5 text-emerald-900">
        <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="h-5 w-5" aria-hidden /> Thank you, your details are saved.</p>
        <p className="mt-1 text-sm">See you soon. If something changes, you can edit them below until your stay ends.</p>
        <button type="button" className="mt-3 text-sm font-medium underline" onClick={() => setDone(false)}>Edit my details</button>
      </div>
    );
  }
  return (
    <form
      className="mt-6 grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await submitGuestCheckinAction(token, form).catch(() => ({ ok: false, error: "Could not reach the server. Please try again." }));
          if (r.ok) setDone(true);
          else setError(r.error ?? "Something went wrong.");
        });
      }}
    >
      <CheckinFields value={form} onChange={setForm} forGuest />
      <label className="flex items-start gap-2 text-sm text-stone-700 sm:col-span-2">
        <input type="checkbox" required className="mt-0.5 h-4 w-4 accent-brand" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        I confirm these details are correct and agree that the host keeps them for the guest register required by law.
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{error}</p>}
      <button className="btn-primary sm:col-span-2" disabled={pending || !agree}>{pending ? "Saving…" : "Send my details"}</button>
    </form>
  );
}
