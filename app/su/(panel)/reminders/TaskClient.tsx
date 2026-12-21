"use client";

import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { createTaskAction, deleteTaskAction, setTaskDoneAction } from "@/app/su/actions";
import { ActionButton, ErrorNote, Modal, useAction } from "@/components/su/client";
import type { TaskView } from "@/lib/reminders";
import type { Role } from "@/lib/types";

const FOR = [
  { key: "anyone", label: "Anyone" },
  { key: "owner", label: "Owner" },
  { key: "manager", label: "Manager" },
  { key: "housekeeping", label: "Housekeeping" },
];

function todayIst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function pretty(d: string): string {
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function AddTaskButton({ properties, role, label = "Add reminder" }: { properties: { slug: string; name: string }[]; role: Role; label?: string }) {
  const [open, setOpen] = useState(false);
  const blank = { title: "", due: todayIst(), propertySlug: "", forRole: role === "housekeeping" ? "housekeeping" : "anyone", notes: "" };
  const [form, setForm] = useState(blank);
  const { pending, error, run } = useAction();
  return (
    <>
      <button className="btn-primary" onClick={() => { setForm(blank); setOpen(true); }}><Plus className="h-4 w-4" aria-hidden /> {label}</button>
      {open && (
        <Modal title="New reminder" onClose={() => setOpen(false)}>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => createTaskAction(form), () => setOpen(false)); }}>
            <label className="block sm:col-span-2"><span className="label">What to remember</span><input className="field" required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Call the plumber about the geyser" /></label>
            <label className="block"><span className="label">Due on</span><input className="field" type="date" required value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></label>
            <label className="block"><span className="label">For</span>
              <select className="field" value={form.forRole} onChange={(e) => setForm({ ...form, forRole: e.target.value })}>
                {FOR.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2"><span className="label">Property (optional)</span>
              <select className="field" value={form.propertySlug} onChange={(e) => setForm({ ...form, propertySlug: e.target.value })}>
                <option value="">Not tied to one</option>
                {properties.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2"><span className="label">Notes (optional)</span><textarea className="field" rows={2} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <div className="sm:col-span-2"><ErrorNote error={error} /></div>
            <button className="btn-primary sm:col-span-2" disabled={pending}>{pending ? "Saving…" : "Save reminder"}</button>
          </form>
        </Modal>
      )}
    </>
  );
}

function TaskRow({ t, today }: { t: TaskView; today?: boolean }) {
  const { pending, error, run } = useAction();
  const overdue = !t.done && t.due < todayIst();
  return (
    <li className="flex items-start gap-3 py-2.5">
      <button
        type="button"
        role="checkbox"
        aria-checked={t.done}
        aria-label={t.done ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`}
        disabled={pending}
        onClick={() => run(() => setTaskDoneAction(t.id, !t.done))}
        className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border transition ${t.done ? "border-brand bg-brand text-white" : "border-stone-300 hover:border-brand"}`}
      >
        {t.done && <Check className="h-3.5 w-3.5" aria-hidden />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={`text-sm ${t.done ? "text-stone-400 line-through" : "font-medium text-stone-900"}`}>{t.title}</p>
        <p className="text-xs text-stone-500">
          <span className={overdue ? "font-medium text-red-700" : ""}>{overdue ? `Overdue · ${pretty(t.due)}` : today ? "Today" : pretty(t.due)}</span>
          {t.property && ` · ${t.property}`}
          {t.forRole !== "anyone" && ` · for ${t.forRole}`}
          {t.done && t.doneBy && ` · done by ${t.doneBy}`}
        </p>
        {t.notes && <p className="mt-0.5 text-xs italic text-stone-500">{t.notes}</p>}
        <ErrorNote error={error} />
      </div>
      <ActionButton className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Delete reminder" label={<Trash2 className="h-4 w-4" aria-label="Delete reminder" />} action={() => deleteTaskAction(t.id)} />
    </li>
  );
}

export function TaskList({ tasks, today }: { tasks: TaskView[]; today?: boolean }) {
  return <ul className="divide-y divide-stone-100">{tasks.map((t) => <TaskRow key={t.id} t={t} today={today && t.due === todayIst()} />)}</ul>;
}
