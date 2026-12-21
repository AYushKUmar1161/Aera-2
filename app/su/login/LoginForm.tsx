"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, User } from "lucide-react";
import { loginAction } from "../actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const [show, setShow] = useState(false);
  const [staff, setStaff] = useState(false);
  const [username, setUsername] = useState("");
  // Kept in state so a wrong try doesn't wipe what was typed (forms reset after an action).
  const [password, setPassword] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.error) {
      input.current?.focus();
      input.current?.select();
    }
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div className="flex rounded-full bg-stone-100 p-1 text-sm" role="tablist" aria-label="Who is signing in">
        {[
          { key: false, label: "Owner" },
          { key: true, label: "Staff" },
        ].map((t) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            aria-selected={staff === t.key}
            onClick={() => {
              setStaff(t.key);
              if (!t.key) setUsername("");
            }}
            className={`flex-1 rounded-full px-3 py-1.5 font-medium transition ${staff === t.key ? "bg-forest text-white" : "text-stone-600 hover:text-stone-900"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {staff && (
        <div className="relative">
          <label htmlFor="username" className="sr-only">Username</label>
          <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="field py-2.5 pl-9"
          />
        </div>
      )}
      <div className="relative">
        <label htmlFor="password" className="sr-only">Password</label>
        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />
        <input
          ref={input}
          id="password"
          name="password"
          type={show ? "text" : "password"}
          autoComplete="current-password"
          required
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(state?.error)}
          aria-describedby={state?.error ? "login-error" : undefined}
          className="field py-2.5 pl-9 pr-10"
        />
        <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 hover:text-stone-700" aria-label={show ? "Hide password" : "Show password"}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {state?.error && <p id="login-error" role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full py-2.5" disabled={pending}>
        {pending ? "Checking…" : <>Login <ArrowRight className="h-4 w-4" aria-hidden /></>}
      </button>
    </form>
  );
}
