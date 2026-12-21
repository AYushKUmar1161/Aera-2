"use client";

import { useId, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { FAQItem } from "@/content/siteContent";

export default function FaqList({ faqs }: { faqs: FAQItem[] }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  const q = query.trim().toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);
  const visible = faqs
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => {
      if (!terms.length) return true;
      const hay = (f.question + " " + f.answer.join(" ")).toLowerCase();
      return terms.every((t) => hay.includes(t));
    });

  return (
    <div>
      <div className="relative">
        <label htmlFor={`${baseId}-search`} className="sr-only">Search the FAQ</label>
        <Search size={18} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          id={`${baseId}-search`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions, e.g. refund, check-in, pets"
          className="w-full rounded-full border border-gray-200 bg-white py-3.5 pl-11 pr-4 text-base outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
      </div>
      <p className="mt-3 text-sm text-gray-500" aria-live="polite">
        {terms.length ? `${visible.length} of ${faqs.length} questions match` : `${faqs.length} questions`}
      </p>

      <ul className="mt-6 divide-y divide-gray-100 overflow-hidden rounded-2xl border border-black/5 bg-white">
        {visible.map(({ f, i }) => {
          const isOpen = terms.length > 0 || open === i;
          const panelId = `${baseId}-panel-${i}`;
          const buttonId = `${baseId}-button-${i}`;
          return (
            <li key={f.question}>
              <h2>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(open === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left transition hover:bg-cream sm:px-6"
                >
                  <span className="font-serif text-xl font-semibold text-brand-ink sm:text-2xl">{f.question}</span>
                  <ChevronDown size={20} aria-hidden className={`shrink-0 text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
              </h2>
              <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!isOpen} className="px-5 pb-6 sm:px-6">
                {f.answer.map((p) => (
                  <p key={p} className="mt-2 leading-relaxed text-gray-600 first:mt-0">{p}</p>
                ))}
              </div>
            </li>
          );
        })}
        {visible.length === 0 && (
          <li className="px-6 py-10 text-center text-gray-600">No questions match &ldquo;{query}&rdquo;. Try another word, or ask us on WhatsApp.</li>
        )}
      </ul>
    </div>
  );
}
