"use client";

import { useState } from "react";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { createStaffAction, deleteStaffAction, updateStaffAction } from "@/app/su/actions";
import { ActionButton, ErrorNote, Modal, useAction } from "@/components/su/client";
import { Badge } from "@/components/su/ui";
import { ROLES, type StaffRole } from "@/lib/types";

type Row = { id: string; name: string; username: string; role: StaffRole; active: boolean; lastLogin: string };

function RoleSelect({ value, onChange }: { value: StaffRole; onChange: (r: StaffRole) => void }) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value as StaffRole)}>
      {ROLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
    </select>
  );
}

export function AddStaffButton() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", role: "housekeeping" as StaffRole, password: "" });
  const { pending, error, run } = useAction();
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden /> Add staff login</button>
      {open && (
        <Modal title="Add staff login" onClose={() => setOpen(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => createStaffAction(form), () => {
                setOpen(false);
                setForm({ name: "", username: "", role: "housekeeping", password: "" });
              });
            }}
          >
            <label className="block"><span className="label">Name</span><input className="field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sunita" /></label>
            <label className="block"><span className="label">Username (what they type to sign in)</span><input className="field" required autoCapitalize="none" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, "") })} placeholder="e.g. sunita" /></label>
            <label className="block"><span className="label">Role</span><RoleSelect value={form.role} onChange={(role) => setForm({ ...form, role })} /></label>
            <p className="text-xs text-stone-500">{ROLES.find((r) => r.key === form.role)?.hint}</p>
            <label className="block"><span className="label">Password (at least 8 characters; tell them in person)</span><input className="field" required minLength={8} type="text" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            <ErrorNote error={error} />
            <button className="btn-primary w-full" disabled={pending}>{pending ? "Adding…" : "Add login"}</button>
          </form>
        </Modal>
      )}
    </>
  );
}

export function StaffRow({ member }: { member: Row }) {
  const [edit, setEdit] = useState(false);
  const [pw, setPw] = useState(false);
  const [form, setForm] = useState({ name: member.name, role: member.role });
  const [password, setPassword] = useState("");
  const { pending, error, message, run } = useAction();
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium text-stone-900">
          {member.name}
          <Badge tone={member.role === "manager" ? "blue" : "green"}>{ROLES.find((r) => r.key === member.role)?.label}</Badge>
          {!member.active && <Badge tone="red">Turned off</Badge>}
        </p>
        <p className="text-xs text-stone-500">Username <span className="font-mono">{member.username}</span> · last sign-in {member.lastLogin}</p>
        {message && <p className="mt-1 text-xs text-emerald-700">{message}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn-ghost px-3 py-1 text-xs" onClick={() => setEdit(true)}><Pencil className="h-3 w-3" aria-hidden /> Edit</button>
        <button className="btn-ghost px-3 py-1 text-xs" onClick={() => setPw(true)}><KeyRound className="h-3 w-3" aria-hidden /> New password</button>
        <ActionButton className="btn-ghost px-3 py-1 text-xs" label={member.active ? "Turn off" : "Turn on"} confirm={member.active ? `Turn off ${member.name}'s login? They are signed out at once.` : undefined} action={() => updateStaffAction(member.id, { active: !member.active })} />
        <ActionButton className="btn-danger px-2 py-1 text-xs" title="Remove login" label={<Trash2 className="h-3.5 w-3.5" aria-label="Remove login" />} confirm={`Remove ${member.name}'s login for good? Their past activity stays in the log.`} action={() => deleteStaffAction(member.id)} />
      </div>
      {edit && (
        <Modal title={`Edit ${member.name}`} onClose={() => setEdit(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => updateStaffAction(member.id, form), () => setEdit(false)); }}>
            <label className="block"><span className="label">Name</span><input className="field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="block"><span className="label">Role</span><RoleSelect value={form.role} onChange={(role) => setForm({ ...form, role })} /></label>
            <ErrorNote error={error} />
            <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
          </form>
        </Modal>
      )}
      {pw && (
        <Modal title={`New password for ${member.name}`} onClose={() => setPw(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => updateStaffAction(member.id, { password }), () => { setPw(false); setPassword(""); }); }}>
            <label className="block"><span className="label">New password (at least 8 characters)</span><input className="field" required minLength={8} type="text" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <p className="text-xs text-stone-500">They are signed out everywhere and use the new password next time.</p>
            <ErrorNote error={error} />
            <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Set password"}</button>
          </form>
        </Modal>
      )}
    </li>
  );
}
