"use client";

import { useState } from "react";
import { ListPlus, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { addStandardSuppliesAction, createSupplyAction, deleteSupplyAction, updateSupplyAction } from "@/app/su/actions";
import { ActionButton, ErrorNote, Modal, useAction } from "@/components/su/client";
import { Badge } from "@/components/su/ui";

type Row = { id: string; name: string; unit: string; quantity: number; minQuantity: number; low: boolean; updatedBy: string };

export function StandardListButton({ slug, name, small = false }: { slug: string; name: string; small?: boolean }) {
  const { pending, error, message, run } = useAction();
  return (
    <span className="inline-flex flex-col items-end">
      <button className={small ? "text-xs font-medium text-clay hover:underline" : "btn-ghost"} disabled={pending} onClick={() => run(() => addStandardSuppliesAction(slug))}>
        {!small && <ListPlus className="h-4 w-4" aria-hidden />}
        {pending ? "Adding…" : small ? "Add usual items" : name}
      </button>
      {(error || message) && <span className={`text-[11px] ${error ? "text-red-700" : "text-stone-500"}`}>{error ?? message}</span>}
    </span>
  );
}

function SupplyForm({ initial, onSubmit, pending, error, places, submit }: {
  initial: { propertySlug: string; name: string; unit: string; quantity: string; minQuantity: string };
  onSubmit: (v: typeof initial) => void; pending: boolean; error: string | null; places?: { slug: string; name: string }[]; submit: string;
}) {
  const [f, setF] = useState(initial);
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); onSubmit(f); }}>
      {places && (
        <label className="block sm:col-span-2"><span className="label">Where</span>
          <select className="field" value={f.propertySlug} onChange={(e) => setF({ ...f, propertySlug: e.target.value })}>
            {places.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label>
      )}
      <label className="block sm:col-span-2"><span className="label">Item</span><input className="field" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Toilet paper" /></label>
      <label className="block"><span className="label">In stock</span><input className="field" type="number" min={0} value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></label>
      <label className="block"><span className="label">Unit</span><input className="field" maxLength={20} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="rolls" /></label>
      <label className="block sm:col-span-2"><span className="label">Warn me when it gets down to</span><input className="field" type="number" min={0} value={f.minQuantity} onChange={(e) => setF({ ...f, minQuantity: e.target.value })} /></label>
      <div className="sm:col-span-2"><ErrorNote error={error} /></div>
      <button className="btn-primary sm:col-span-2" disabled={pending}>{pending ? "Saving…" : submit}</button>
    </form>
  );
}

export function AddSupplyButton({ places }: { places: { slug: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction();
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden /> Add item</button>
      {open && (
        <Modal title="Add supply item" onClose={() => setOpen(false)}>
          <SupplyForm
            places={places}
            submit="Add item"
            pending={pending}
            error={error}
            initial={{ propertySlug: places[0]?.slug ?? "general", name: "", unit: "pcs", quantity: "0", minQuantity: "2" }}
            onSubmit={(f) => run(() => createSupplyAction({ ...f, quantity: Number(f.quantity), minQuantity: Number(f.minQuantity) }), () => setOpen(false))}
          />
        </Modal>
      )}
    </>
  );
}

export function SupplyRow({ s }: { s: Row }) {
  const [edit, setEdit] = useState(false);
  const { pending, error, run } = useAction();
  const step = (delta: number) => run(() => updateSupplyAction(s.id, { delta }));
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-stone-900">{s.name}{s.low && <Badge tone="red">Running low</Badge>}</p>
        <p className="text-xs text-stone-500">Warn at {s.minQuantity} {s.unit}{s.updatedBy ? ` · last counted by ${s.updatedBy}` : ""}</p>
        <ErrorNote error={error} />
      </div>
      <div className="flex items-center gap-1">
        <button type="button" className="su-iconbtn rounded-full p-1.5" disabled={pending || s.quantity === 0} onClick={() => step(-1)} aria-label={`One less ${s.name}`}><Minus className="h-3.5 w-3.5" /></button>
        <span className={`w-14 text-center font-serif text-xl font-semibold ${s.low ? "text-red-700" : "text-stone-900"}`} aria-live="polite">{s.quantity}<span className="ml-0.5 font-sans text-[10px] font-normal text-stone-400">{s.unit}</span></span>
        <button type="button" className="su-iconbtn rounded-full p-1.5" disabled={pending} onClick={() => step(1)} aria-label={`One more ${s.name}`}><Plus className="h-3.5 w-3.5" /></button>
        <button type="button" className="ml-1 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700" onClick={() => setEdit(true)} aria-label={`Edit ${s.name}`}><Pencil className="h-3.5 w-3.5" /></button>
        <ActionButton className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Delete item" label={<Trash2 className="h-3.5 w-3.5" aria-label={`Delete ${s.name}`} />} action={() => deleteSupplyAction(s.id)} />
      </div>
      {edit && (
        <Modal title={`Edit ${s.name}`} onClose={() => setEdit(false)}>
          <SupplyForm
            submit="Save"
            pending={pending}
            error={error}
            initial={{ propertySlug: "", name: s.name, unit: s.unit, quantity: String(s.quantity), minQuantity: String(s.minQuantity) }}
            onSubmit={(f) => run(() => updateSupplyAction(s.id, { name: f.name, unit: f.unit, quantity: Number(f.quantity), minQuantity: Number(f.minQuantity) }), () => setEdit(false))}
          />
        </Modal>
      )}
    </li>
  );
}
