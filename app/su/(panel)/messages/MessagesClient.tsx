"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { runMessagesNowAction, saveAutomationAction } from "@/app/su/actions";
import { ErrorNote, useAction } from "@/components/su/client";

type Kind = { key: string; label: string; when: string };

export function AutomationForm({ enabled, kinds, kindList, canEnable }: { enabled: boolean; kinds: Record<string, boolean>; kindList: Kind[]; canEnable: boolean }) {
  const [on, setOn] = useState(enabled);
  const [k, setK] = useState(kinds);
  const { pending, error, message, run } = useAction();
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => saveAutomationAction({ enabled: on, kinds: k })); }}>
      <label className="flex items-center gap-2 text-sm font-medium text-stone-900">
        <input type="checkbox" className="h-4 w-4 accent-brand" checked={on} disabled={!canEnable && !on} onChange={(e) => setOn(e.target.checked)} />
        Send messages automatically
      </label>
      {!canEnable && <p className="text-xs text-amber-800">Set up email or WhatsApp first (see Connections).</p>}
      <ul className="space-y-2 pl-6">
        {kindList.map((x) => (
          <li key={x.key}>
            <label className="flex items-start gap-2 text-sm text-stone-700">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={k[x.key] !== false} onChange={(e) => setK({ ...k, [x.key]: e.target.checked })} />
              <span><span className="font-medium text-stone-900">{x.label}</span> <span className="text-stone-500">· {x.when}</span></span>
            </label>
          </li>
        ))}
      </ul>
      <ErrorNote error={error} />
      {message && <p role="status" className="text-sm text-emerald-700">{message}.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function RunNowButton() {
  const { pending, error, message, run } = useAction();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button className="btn-ghost" disabled={pending} onClick={() => run(() => runMessagesNowAction())}><Send className="h-4 w-4" aria-hidden /> {pending ? "Sending…" : "Send due messages now"}</button>
      {(message || error) && <span className={`text-xs ${error ? "text-red-700" : "text-stone-500"}`}>{error ?? message}</span>}
    </span>
  );
}
