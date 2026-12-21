"use client";

import { useEffect, useId, useRef, useState } from "react";
import { HelpCircle, MessageCircle, Search, X } from "lucide-react";
import { FAQS } from "@/content/siteContent";
import { DEFAULT_WHATSAPP_TEXT, whatsappLink } from "./contact";
import { searchFaqs } from "./faqSearch";

const SUGGESTIONS = ["Check-in time", "Cancellation", "Payment", "Pets", "Amenities"];

export default function HelpWidget() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const inputId = useId();

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const results = query.trim() ? searchFaqs(FAQS, query, 3) : [];

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Quick answers"
          className="flex max-h-[70vh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between bg-brand-dark px-4 py-3 text-white">
            <p className="font-serif text-xl font-semibold">Questions?</p>
            <button
              type="button"
              aria-label="Close quick answers"
              className="rounded-full p-1 hover:bg-white/10"
              onClick={() => {
                setOpen(false);
                toggleRef.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          </div>
          <div className="border-b border-gray-100 p-4">
            <label htmlFor={inputId} className="label">Ask about timings, payment, rules…</label>
            <div className="relative">
              <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                ref={inputRef}
                id={inputId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. What time is check-in?"
                className="field pl-9"
                autoComplete="off"
              />
            </div>
            {!query && (
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setQuery(s)}
                    className="rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-600 hover:border-brand hover:text-brand-dark"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-4" aria-live="polite">
            {query.trim() && results.length === 0 && (
              <p className="text-sm text-gray-600">
                We couldn&apos;t find that in our FAQ. Message us on WhatsApp and we&apos;ll reply quickly.
              </p>
            )}
            <ul className="space-y-4">
              {results.map((r) => (
                <li key={r.question} className="rounded-xl bg-brand-soft/60 p-3">
                  <p className="text-sm font-semibold text-brand-ink">{r.question}</p>
                  {r.answer.map((p) => (
                    <p key={p} className="mt-1 text-sm leading-relaxed text-gray-700">{p}</p>
                  ))}
                </li>
              ))}
            </ul>
            {!query.trim() && <p className="text-sm text-gray-500">Type a question or tap a topic above. All answers come from our FAQ.</p>}
          </div>
          <div className="border-t border-gray-100 p-3">
            <a
              href={whatsappLink(query.trim() ? `Hi AeraLiving, I have a question: ${query.trim()}` : DEFAULT_WHATSAPP_TEXT)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-medium text-white hover:brightness-95"
            >
              <MessageCircle size={16} aria-hidden /> Still unsure? Chat on WhatsApp
            </a>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-medium text-brand-ink shadow-lg ring-1 ring-black/5 hover:bg-gray-50"
        >
          <HelpCircle size={18} aria-hidden /> Questions?
        </button>
        <a
          href={whatsappLink(DEFAULT_WHATSAPP_TEXT)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with AeraLiving on WhatsApp"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105"
        >
          <MessageCircle size={24} aria-hidden />
        </a>
      </div>
    </div>
  );
}
