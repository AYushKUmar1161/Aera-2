"use client";

import { useState } from "react";
import { Check, Plus, RotateCcw, Trash2 } from "lucide-react";
import { createMaintenanceAction, deleteMaintenanceAction, setMaintenanceStatusAction } from "@/app/su/actions";
import { ActionButton, ErrorNote, Modal, useAction } from "@/components/su/client";
import { PAYMENT_METHODS } from "@/lib/types";

export function AddJob({ properties, defaultProperty }: { properties: { slug: string; name: string }[]; defaultProperty: string }) {
  const [open, setOpen] = useState(false);
  const first = defaultProperty !== "all" ? defaultProperty : properties[0]?.slug ?? "";
  const [form, setForm] = useState({ propertySlug: first, title: "", details: "", priority: "normal" });
  const { pending, error, run } = useAction();
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden /> Add job</button>
      {open && (
        <Modal title="Something to fix" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => createMaintenanceAction(form), () => { setOpen(false); setForm({ ...form, title: "", details: "" }); }); }}>
            <div>
              <label className="label" htmlFor="mt-p">Property</label>
              <select id="mt-p" className="field" value={form.propertySlug} onChange={(e) => setForm({ ...form, propertySlug: e.target.value })}>
                {properties.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="mt-t">What needs fixing?</label>
              <input id="mt-t" className="field" value={form.title} required maxLength={120} placeholder="Geyser not heating in bathroom" onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="mt-d">Details (optional)</label>
              <textarea id="mt-d" rows={3} className="field" value={form.details} maxLength={1000} onChange={(e) => setForm({ ...form, details: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="mt-pr">Priority</label>
              <select id="mt-pr" className="field" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="urgent">Urgent: affects guests now</option>
                <option value="normal">Normal</option>
                <option value="low">Low: when there's time</option>
              </select>
            </div>
            <ErrorNote error={error} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Add job"}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function JobActions({ id, status, title }: { id: string; status: "open" | "fixed"; title: string }) {
  const [fixing, setFixing] = useState(false);
  const [cost, setCost] = useState("");
  const [method, setMethod] = useState("Cash");
  const { pending, error, run } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status === "open" ? (
        <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setFixing(true)}><Check className="h-3.5 w-3.5" aria-hidden /> Mark fixed</button>
      ) : (
        <ActionButton className="btn-ghost px-2.5 py-1 text-xs" label={<><RotateCcw className="h-3.5 w-3.5" aria-hidden /> Open again</>} action={() => setMaintenanceStatusAction(id, "open")} />
      )}
      <ActionButton className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Move to trash" label={<Trash2 className="h-4 w-4" aria-label="Move to trash" />}
        confirm={`Move "${title}" to the trash?`} action={() => deleteMaintenanceAction(id)} />
      {fixing && (
        <Modal title="Mark as fixed" onClose={() => setFixing(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => setMaintenanceStatusAction(id, "fixed", Number(cost) || 0, method), () => setFixing(false)); }}>
            <p className="text-sm text-stone-600">{title}</p>
            <div>
              <label className="label" htmlFor={`cost-${id}`}>What did it cost? (₹, optional)</label>
              <input id={`cost-${id}`} type="number" min={0} className="field" value={cost} onChange={(e) => setCost(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor={`cm-${id}`}>Paid by</label>
              <select id={`cm-${id}`} className="field" value={method} onChange={(e) => setMethod(e.target.value)}>
                {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
              <p className="mt-1 text-xs text-stone-500">If you enter a cost, it is also added to Expenses under "Repairs &amp; maintenance".</p>
            </div>
            <ErrorNote error={error} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setFixing(false)}>Cancel</button>
              <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Mark fixed"}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
