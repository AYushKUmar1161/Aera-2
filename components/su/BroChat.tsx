"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, RotateCcw, Send, X } from "lucide-react";
import { assistantDecideAction, assistantNewChatAction, assistantSendAction, assistantViewAction } from "@/app/su/assistant-actions";
import type { ChatView } from "@/lib/assistant";

const LOGO = "/brand/aeraliving-logo.jpeg";
const EXAMPLES = ["Who is arriving this week?", "How much did we make last month?", "Is Retro Den free 24 to 27 Dec?", "Which guests still owe money?"];

function Avatar({ size = 28 }: { size?: number }) {
  return <Image src={LOGO} alt="" width={size} height={size} className="flex-shrink-0 rounded-full object-cover ring-1 ring-stone-200" style={{ width: size, height: size }} />;
}

/** "Bro": the owner's chat assistant, a floating button at the bottom right of every dashboard page. */
export function BroChat({ ready, engine }: { ready: boolean; engine: "groq" | "anthropic" }) {
  const service = engine === "groq" ? "Groq" : "Anthropic";
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<ChatView | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const go = (fn: () => ReturnType<typeof assistantSendAction>) => {
    setError(null);
    start(async () => {
      const r = await fn().catch(() => ({ ok: false as const, error: "Could not reach the server." }));
      setAsked(null);
      if (r.ok) setView(r.view);
      else setError(r.error);
    });
  };

  // Load the chat the first time it is opened.
  useEffect(() => {
    if (open && ready && !view) go(() => assistantViewAction());
    if (open) setTimeout(() => input.current?.focus(), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" }); // returns a Promise in newer browsers, so never return it from the effect
  }, [view, asked, pending, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const send = (q: string) => {
    const words = q.trim();
    if (!words || pending) return;
    setText("");
    setAsked(words);
    go(() => assistantSendAction(words));
  };

  const lines = view?.lines ?? [];
  const waiting = view?.pending ?? [];

  return (
    <div className="print:hidden">
      {open && (
        <section
          role="dialog"
          aria-label="Chat with Bro"
          className="card fixed inset-x-2 bottom-20 top-16 z-40 flex flex-col overflow-hidden shadow-2xl sm:inset-x-auto sm:bottom-28 sm:right-6 sm:top-auto sm:h-[min(600px,calc(100vh-9rem))] sm:w-[390px]"
        >
          <header className="flex items-center gap-3 border-b border-stone-100 bg-[#232f52] px-4 py-3 text-white">
            <Avatar size={36} />
            <div className="min-w-0 flex-1">
              <p className="font-serif text-xl font-semibold leading-none">Bro</p>
              <p className="mt-0.5 text-[11px] text-white/70">{ready ? `Your AeraLiving assistant · via ${service}` : "Not set up yet"}</p>
            </div>
            {ready && (
              <button type="button" className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white" title="New chat" aria-label="New chat" disabled={pending} onClick={() => go(() => assistantNewChatAction())}>
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button type="button" className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Close chat" onClick={() => setOpen(false)}>
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {!ready ? (
              <div className="flex gap-2">
                <Avatar />
                <div className="rounded-2xl rounded-tl-sm bg-stone-50 px-3.5 py-2.5 text-sm text-stone-700">
                  <p>Hi, I&apos;m Bro. I&apos;m not switched on yet. To turn me on, on this computer:</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-4">
                    <li>sign in once with <code className="rounded bg-stone-100 px-1">ant auth login</code> (Anthropic&apos;s command-line tool), or</li>
                    <li>put <code className="rounded bg-stone-100 px-1">ANTHROPIC_API_KEY=…</code> from the Claude Console in <code className="rounded bg-stone-100 px-1">.env.local</code>,</li>
                    <li>then restart the dashboard.</li>
                  </ol>
                  <p className="mt-2 text-xs text-stone-500">Billed to your Claude Console account. Your questions and the booking details I look up are sent to Anthropic.</p>
                </div>
              </div>
            ) : (
              <>
                {lines.length === 0 && !asked && (
                  <div className="flex gap-2">
                    <Avatar />
                    <div className="space-y-2">
                      <div className="rounded-2xl rounded-tl-sm bg-stone-50 px-3.5 py-2.5 text-sm text-stone-800">
                        <p>Hi, I&apos;m Bro. Ask me about bookings, free dates or money. I can also add bookings, blocks, payments and expenses, but only after you press Confirm.</p>
                        <p className="mt-1.5 text-[11px] text-stone-500">Your questions and the booking details I look up are sent to {service} to answer them.</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {EXAMPLES.map((q) => (
                          <button key={q} type="button" className="rounded-full border border-stone-200 px-2.5 py-1 text-xs text-stone-700 hover:border-clay hover:text-clay" onClick={() => send(q)} disabled={pending}>{q}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                {lines.map((l, i) =>
                  l.role === "user" ? (
                    <div key={i} className="flex justify-end">
                      <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-forest px-3.5 py-2 text-sm text-white">{l.text}</p>
                    </div>
                  ) : (
                    <div key={i} className="flex gap-2">
                      <Avatar />
                      <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-stone-50 px-3.5 py-2 text-sm text-stone-800">
                        {l.used.length > 0 && <p className="mb-1 text-[10.5px] text-stone-400">{l.used.join(" · ")}</p>}
                        {l.text && <p className="whitespace-pre-wrap">{l.text}</p>}
                      </div>
                    </div>
                  ),
                )}
                {asked && (
                  <div className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-forest px-3.5 py-2 text-sm text-white opacity-80">{asked}</p>
                  </div>
                )}
                {waiting.map((p) => (
                  <div key={p.id} className="ml-9 rounded-2xl border border-clay/40 bg-clay-soft p-3 text-sm">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-clay-dark">Confirm this change</p>
                    <p className="mt-1 text-stone-900">{p.summary}</p>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" className="btn-primary px-3 py-1.5 text-xs" disabled={pending} onClick={() => go(() => assistantDecideAction(p.id, true))}><Check className="h-3.5 w-3.5" aria-hidden /> Confirm</button>
                      <button type="button" className="btn-ghost px-3 py-1.5 text-xs" disabled={pending} onClick={() => go(() => assistantDecideAction(p.id, false))}><X className="h-3.5 w-3.5" aria-hidden /> Cancel</button>
                    </div>
                  </div>
                ))}
                {pending && (
                  <div className="flex items-center gap-2">
                    <Avatar />
                    <span className="flex gap-1 rounded-2xl bg-stone-50 px-3.5 py-3" aria-label="Bro is typing">
                      {[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400" style={{ animationDelay: `${d}ms` }} />)}
                    </span>
                  </div>
                )}
                {view?.notice && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{view.notice}</p>}
              </>
            )}
            {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <div ref={end} />
          </div>

          {ready && (
            <form className="flex gap-2 border-t border-stone-100 p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
              <input
                ref={input}
                className="field flex-1"
                placeholder={waiting.length ? "Or type something else (cancels the change)…" : "Message Bro…"}
                value={text}
                maxLength={4000}
                onChange={(e) => setText(e.target.value)}
                aria-label="Message Bro"
              />
              <button className="btn-primary px-3" disabled={pending || !text.trim()} aria-label="Send"><Send className="h-4 w-4" aria-hidden /></button>
            </form>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Close chat with Bro" : "Chat with Bro"}
        title="Chat with Bro"
        className="group fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-[#232f52] p-1 pr-4 text-white shadow-xl ring-2 ring-white transition hover:scale-[1.03] sm:bottom-6 sm:right-6"
      >
        <Image src={LOGO} alt="" width={48} height={48} className="h-12 w-12 rounded-full object-cover" priority />
        <span className="font-serif text-lg font-semibold">{open ? "Close" : "Bro"}</span>
      </button>
    </div>
  );
}
