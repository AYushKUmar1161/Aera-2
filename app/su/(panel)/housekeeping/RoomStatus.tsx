"use client";

import { useState } from "react";
import { setHousekeepingAction } from "@/app/su/actions";
import { ErrorNote, useAction } from "@/components/su/client";
import { HOUSEKEEPING_STATUSES, type HousekeepingStatus } from "@/lib/types";

export function RoomStatus({ slug, date, status, note }: { slug: string; date: string; status: HousekeepingStatus; note: string }) {
  const [text, setText] = useState(note);
  const { pending, error, run } = useAction();
  return (
    <div className="mt-3 border-t border-stone-100 pt-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Room status">
        {HOUSEKEEPING_STATUSES.map((s) => (
          <button key={s.key} type="button" disabled={pending} aria-pressed={status === s.key}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium ring-1 transition ${status === s.key ? "bg-brand-dark text-white ring-brand-dark" : "bg-white text-stone-700 ring-stone-200 hover:bg-stone-50"}`}
            onClick={() => run(() => setHousekeepingAction(slug, date, s.key, text))}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <label className="sr-only" htmlFor={`hk-${slug}`}>Note</label>
        <input id={`hk-${slug}`} className="field py-1.5 text-xs" placeholder="Note for the cleaner: change bedsheets, restock tea…" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="btn-ghost px-3 py-1.5 text-xs" disabled={pending || text === note} onClick={() => run(() => setHousekeepingAction(slug, date, status, text))}>Save</button>
      </div>
      <ErrorNote error={error} />
    </div>
  );
}
