"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { setFormCAction } from "@/app/su/actions";
import { ErrorNote, useAction } from "@/components/su/client";

export function FormCCard({ id, title, sub, fields }: { id: string; title: string; sub: string; fields: [string, string][] }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [ref, setRef] = useState("");
  const { pending, error, run } = useAction();
  const missing = fields.filter(([, v]) => !v).map(([k]) => k);
  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }
  return (
    <div className="min-w-0 rounded-2xl border border-stone-200 p-4">
      <p className="font-medium text-stone-900">{title}</p>
      <p className="mb-3 text-xs text-stone-500">{sub}</p>
      <dl className="divide-y divide-stone-100 text-sm">
        {fields.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2 py-1.5">
            <dt className="w-28 flex-shrink-0 text-xs text-stone-500 sm:w-44">{label}</dt>
            <dd className={`min-w-0 flex-1 truncate ${value ? "text-stone-900" : "italic text-stone-400"}`}>{value || "missing"}</dd>
            {value && (
              <button type="button" onClick={() => copy(label, value)} className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label={`Copy ${label}`}>
                {copied === label ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        ))}
      </dl>
      {missing.length > 0 && <p className="mt-2 text-xs text-amber-800">Missing: {missing.join(", ")}. Fill them in the booking's Check-in details.</p>}
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => setFormCAction(id, ref)); }}>
        <label className="sr-only" htmlFor={`fc-${id}`}>Form C application number</label>
        <input id={`fc-${id}`} className="field min-w-0" required placeholder="Form C application number" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={60} />
        <button className="btn-primary flex-shrink-0" disabled={pending}>{pending ? "Saving…" : "Mark filed"}</button>
      </form>
      <ErrorNote error={error} />
    </div>
  );
}
