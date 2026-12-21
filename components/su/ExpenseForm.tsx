"use client";

import { useRef, useState } from "react";
import { FileText, ImagePlus, X } from "lucide-react";
import { createExpenseAction } from "@/app/su/actions";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, type Receipt } from "@/lib/types";
import { ErrorNote, useAction } from "./client";

const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** Shrinks a photo in the browser so it fits in the database (under ~850 KB). */
async function prepareFile(file: File): Promise<Receipt> {
  if (file.type === "application/pdf") {
    if (file.size > 600_000) throw new Error("PDF is too large (max 600 KB). Take a photo instead.");
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => rej(new Error("Could not read the file."));
      r.readAsDataURL(file);
    });
    return { name: file.name, type: file.type, dataUrl };
  }
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error("Choose a photo (JPG, PNG, WEBP) or a PDF.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo format can't be read here. Try a JPG or PNG.");
  });
  for (const [max, quality] of [[1600, 0.78], [1280, 0.7], [1000, 0.6], [800, 0.55]] as const) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrl.length < 850_000) return { name: file.name.replace(/\.\w+$/, "") + ".jpg", type: "image/jpeg", dataUrl };
  }
  throw new Error("The photo is too large even after shrinking.");
}

export function ExpenseForm({ properties, onDone, receiptFirst = false }: { properties: { slug: string; name: string }[]; onDone?: () => void; receiptFirst?: boolean }) {
  const blank = { date: todayIso(), amount: "", category: "Cleaning", merchant: "", propertySlug: "general", paymentMethod: "UPI", paidBy: "", notes: "" };
  const [form, setForm] = useState(blank);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { pending, error, run } = useAction();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function pick(file?: File | null) {
    setFileError(null);
    setSaved(false);
    if (!file) return;
    try {
      setReceipt(await prepareFile(file));
    } catch (e) {
      setFileError(e instanceof Error ? e.message : "Could not use this file.");
    }
  }

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        run(() => createExpenseAction(form, receipt), () => {
          setForm({ ...blank, date: form.date, paymentMethod: form.paymentMethod, paidBy: form.paidBy });
          setReceipt(null);
          setSaved(true);
          onDone?.();
        });
      }}
    >
      <div
        className={`sm:col-span-2 ${receiptFirst ? "" : "order-[90]"} rounded-2xl border-2 border-dashed p-4 text-center transition ${dragging ? "border-brand bg-brand-soft" : "border-stone-200"}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
      >
        <input ref={input} type="file" accept="image/*,application/pdf" className="sr-only" id="receipt-file" onChange={(e) => pick(e.target.files?.[0])} />
        {receipt ? (
          <div className="flex items-center gap-3 text-left">
            {receipt.type.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={receipt.dataUrl} alt="Receipt preview" className="h-20 w-20 rounded-lg object-cover ring-1 ring-stone-200" />
            ) : (
              <FileText className="h-12 w-12 text-stone-400" aria-hidden />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-stone-900">{receipt.name}</p>
              <p className="text-xs text-stone-400">{Math.round(receipt.dataUrl.length * 0.75 / 1024)} KB · will be saved with this expense</p>
            </div>
            <button type="button" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" onClick={() => setReceipt(null)} aria-label="Remove receipt"><X className="h-4 w-4" /></button>
          </div>
        ) : (
          <label htmlFor="receipt-file" className="flex cursor-pointer flex-col items-center gap-1 py-2 text-sm text-stone-500">
            <ImagePlus className="h-6 w-6 text-stone-400" aria-hidden />
            <span><span className="font-medium text-brand">Choose a receipt photo or PDF</span> or drop it here</span>
            <span className="text-xs text-stone-400">{receiptFirst ? "Then fill in the details below." : "Optional."}</span>
          </label>
        )}
        {fileError && <p role="alert" className="mt-2 text-xs text-red-600">{fileError}</p>}
      </div>
      <div>
        <label className="label" htmlFor="e-amount">Amount (₹)</label>
        <input id="e-amount" type="number" min={1} step="0.01" className="field" value={form.amount} onChange={set("amount")} required />
      </div>
      <div>
        <label className="label" htmlFor="e-date">Date</label>
        <input id="e-date" type="date" className="field" value={form.date} onChange={set("date")} required />
      </div>
      <div>
        <label className="label" htmlFor="e-cat">Category</label>
        <select id="e-cat" className="field" value={form.category} onChange={set("category")}>
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="e-prop">Property</label>
        <select id="e-prop" className="field" value={form.propertySlug} onChange={set("propertySlug")}>
          <option value="general">General (not one property)</option>
          {properties.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="e-merchant">Paid to (shop / person)</label>
        <input id="e-merchant" className="field" value={form.merchant} onChange={set("merchant")} maxLength={120} />
      </div>
      <div>
        <label className="label" htmlFor="e-method">Paid by</label>
        <div className="flex gap-2">
          <select id="e-method" className="field" value={form.paymentMethod} onChange={set("paymentMethod")} aria-label="Payment method">
            {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <input className="field" value={form.paidBy} onChange={set("paidBy")} placeholder="Who paid" aria-label="Who paid" maxLength={60} />
        </div>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="e-notes">Notes</label>
        <input id="e-notes" className="field" value={form.notes} onChange={set("notes")} maxLength={500} />
      </div>
      <div className="order-[100] flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
        <div className="mr-auto"><ErrorNote error={error} />{saved && <p role="status" className="text-sm text-emerald-700">Saved.</p>}</div>
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save expense"}</button>
      </div>
    </form>
  );
}
