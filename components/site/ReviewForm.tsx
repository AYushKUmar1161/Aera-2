"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Star } from "lucide-react";
import { PROPERTY_OPTIONS } from "./listings";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export default function ReviewForm() {
  const [name, setName] = useState("");
  const [propertySlug, setPropertySlug] = useState("");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!rating) return setError("Please choose a rating from 1 to 5 stars.");
    setBusy(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, rating, text, propertySlug: propertySlug || undefined, website }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-brand/20 bg-brand-soft p-8 text-center" role="status">
        <CheckCircle2 size={40} aria-hidden className="mx-auto text-brand" />
        <h3 className="mt-4 font-serif text-3xl font-semibold text-brand-ink">Thank you, {name.split(" ")[0] || "friend"}!</h3>
        <p className="mt-2 text-gray-700">Your review has been received. It will appear on this page after a quick approval by our team.</p>
        <button
          type="button"
          className="mt-6 text-sm font-medium text-brand-dark underline"
          onClick={() => {
            setDone(false);
            setName("");
            setText("");
            setRating(0);
            setPropertySlug("");
          }}
        >
          Write another review
        </button>
      </div>
    );
  }

  const shown = hover || rating;

  return (
    <form onSubmit={submit} className="relative rounded-2xl border border-black/5 bg-white p-6 shadow-sm sm:p-8" noValidate>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="rv-name" className="label">Your name</label>
          <input id="rv-name" className="field" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="rv-property" className="label">Where did you stay? (optional)</label>
          <select id="rv-property" className="field" value={propertySlug} onChange={(e) => setPropertySlug(e.target.value)}>
            <option value="">Choose a property</option>
            {PROPERTY_OPTIONS.map((p) => (
              <option key={p.slug} value={p.slug}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="mt-5">
        <legend className="label">Your rating</legend>
        <div className="flex items-center gap-3">
          <div className="flex" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n > 1 ? "s" : ""} – ${LABELS[n]}`}
                onClick={() => setRating(n)}
                onMouseEnter={() => setHover(n)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                    e.preventDefault();
                    setRating(Math.min(5, (rating || 0) + 1));
                  } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                    e.preventDefault();
                    setRating(Math.max(1, (rating || 2) - 1));
                  }
                }}
                className="rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <Star size={30} aria-hidden className={n <= shown ? "fill-amber-400 text-amber-400" : "fill-transparent text-gray-300"} />
              </button>
            ))}
          </div>
          <span className="text-sm text-gray-600" aria-live="polite">{shown ? LABELS[shown] : "Tap a star"}</span>
        </div>
      </fieldset>

      <div className="mt-5">
        <label htmlFor="rv-text" className="label">Your review</label>
        <textarea
          id="rv-text"
          rows={5}
          required
          maxLength={1500}
          className="field resize-y"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What did you love about your stay?"
        />
        <p className="mt-1 text-right text-xs text-gray-400">{text.length}/1500</p>
      </div>

      {/* Honeypot: hidden from people, bots tend to fill it in. */}
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="rv-website">Website</label>
        <input id="rv-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <button type="submit" disabled={busy} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-dark px-6 py-3.5 font-medium text-white transition hover:bg-brand disabled:opacity-60">
        {busy && <Loader2 size={18} aria-hidden className="animate-spin" />}
        {busy ? "Sending…" : "Submit review"}
      </button>
      <p className="mt-3 text-center text-xs text-gray-500">Reviews are published after a quick check by our team.</p>
    </form>
  );
}
