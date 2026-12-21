"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Loader2, MessageCircle, RotateCcw } from "lucide-react";
import { addDays, MONTH_NAMES, nightsBetween, today as indiaToday } from "@/lib/dates";
import { prettyDate, rupees, whatsappLink } from "./contact";
import { quoteStay, simpleRules } from "@/lib/pricing";
import type { PriceRules } from "@/lib/types";

type Availability = { pricePerNight: number; pricing: PriceRules; maxGuests: number; from: string; to: string; taken: Set<string> };
type Result = { id: string; nights: number; quote: number; propertyName: string; checkIn: string; checkOut: string; guests: number; name: string };

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MAX_NIGHTS = 60;

function monthKey(date: string): string {
  return date.slice(0, 7) + "-01";
}
function shiftMonth(first: string, delta: number): string {
  const [y, m] = first.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-01`;
}
function monthIndex(first: string): number {
  const [y, m] = first.split("-").map(Number);
  return y * 12 + m - 1;
}
function weekday(date: string): number {
  return new Date(date + "T00:00:00Z").getUTCDay();
}

export default function BookingWidget({
  slug,
  name,
  fallbackPrice,
  fallbackGuests,
}: {
  slug: string;
  name: string;
  fallbackPrice: number;
  fallbackGuests: number;
}) {
  const [avail, setAvail] = useState<Availability | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState(() => monthKey(indiaToday()));

  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [checkOut, setCheckOut] = useState<string | null>(null);
  const [guests, setGuests] = useState(Math.min(2, fallbackGuests));

  const [guestName, setGuestName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch(`/api/availability?property=${encodeURIComponent(slug)}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        pricePerNight?: number;
        pricing?: PriceRules;
        maxGuests?: number;
        from?: string;
        to?: string;
        taken?: string[];
      };
      if (!res.ok || !data.ok || !data.from || !data.to) throw new Error(data.error || "Availability could not be loaded.");
      setAvail({
        pricePerNight: Number(data.pricePerNight) || fallbackPrice,
        pricing: data.pricing && Array.isArray(data.pricing.seasons) ? data.pricing : simpleRules(Number(data.pricePerNight) || fallbackPrice),
        maxGuests: Number(data.maxGuests) || fallbackGuests,
        from: data.from,
        to: data.to,
        taken: new Set(data.taken ?? []),
      });
      setView((v) => (monthIndex(v) < monthIndex(monthKey(data.from!)) ? monthKey(data.from!) : v));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Availability could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [slug, fallbackPrice, fallbackGuests]);

  useEffect(() => {
    load();
  }, [load]);

  const minDate = avail?.from ?? indiaToday();
  const price = avail?.pricePerNight ?? fallbackPrice;
  const maxGuests = avail?.maxGuests ?? fallbackGuests;

  /** A night that cannot be booked: already taken, or past the range we know about. */
  const nightBlocked = useCallback((d: string) => !avail || avail.taken.has(d) || d >= avail.to, [avail]);
  const canCheckIn = useCallback((d: string) => d >= minDate && !nightBlocked(d), [minDate, nightBlocked]);

  /** Latest allowed check-out for the chosen check-in (the first blocked night may be the check-out day). */
  const lastCheckOut = useMemo(() => {
    if (!checkIn) return null;
    let d = addDays(checkIn, 1);
    while (nightsBetween(checkIn, d) < MAX_NIGHTS && !nightBlocked(d)) d = addDays(d, 1);
    return d;
  }, [checkIn, nightBlocked]);

  const choosingCheckOut = !!checkIn && !checkOut;
  const validCheckOut = (d: string) => !!checkIn && !!lastCheckOut && d > checkIn && d <= lastCheckOut;

  function pick(d: string) {
    setError("");
    if (choosingCheckOut && validCheckOut(d)) {
      setCheckOut(d);
      return;
    }
    if (canCheckIn(d)) {
      setCheckIn(d);
      setCheckOut(null);
    }
  }

  function clearDates() {
    setCheckIn(null);
    setCheckOut(null);
  }

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const quote = checkIn && checkOut && nights > 0 ? quoteStay(avail?.pricing ?? simpleRules(price), checkIn, checkOut) : null;
  const total = quote?.total ?? nights * price;

  const firstMonth = monthKey(minDate);
  const lastMonth = monthKey(avail ? addDays(avail.to, -1) : addDays(minDate, 364));
  const canPrev = monthIndex(view) > monthIndex(firstMonth);
  const canNext = monthIndex(shiftMonth(view, 1)) < monthIndex(lastMonth);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!checkIn || !checkOut) return setError("Please choose your check-in and check-out dates on the calendar.");
    if (!guestName.trim()) return setError("Please enter your name.");
    if (!/^[+\d][\d\s-]{6,18}$/.test(phone.trim())) return setError("Please enter a valid phone number, e.g. 98765 43210.");
    setBusy(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertySlug: slug,
          name: guestName.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          guests,
          checkIn,
          checkOut,
          message: message.trim() || undefined,
          website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; id?: string; nights?: number; quote?: number; propertyName?: string };
      if (!res.ok || !data.ok) {
        const msg = data.error || "Your request could not be sent. Please try again.";
        if (/taken|dates/i.test(msg)) load();
        throw new Error(msg);
      }
      setResult({
        id: data.id ?? "",
        nights: data.nights ?? nights,
        quote: data.quote ?? total,
        propertyName: data.propertyName || name,
        checkIn,
        checkOut,
        guests,
        name: guestName.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your request could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const wa = [
      `Hi AeraLiving, I just sent a booking request on your website.`,
      `Stay: ${result.propertyName}`,
      `Dates: ${prettyDate(result.checkIn)} to ${prettyDate(result.checkOut)} (${result.nights} night${result.nights === 1 ? "" : "s"})`,
      `Guests: ${result.guests}`,
      `Quoted total: ${rupees(result.quote)}`,
      `Name: ${result.name}`,
      result.id ? `Request ref: ${result.id}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return (
      <div className="rounded-2xl border border-brand/20 bg-white p-6 shadow-sm sm:p-10" role="status" aria-live="polite">
        <div className="mx-auto max-w-xl text-center">
          <CheckCircle2 size={48} aria-hidden className="mx-auto text-brand" />
          <h3 className="mt-4 font-serif text-3xl font-semibold text-brand-ink sm:text-4xl">Request sent, thank you!</h3>
          <p className="mt-3 text-gray-700">
            We&apos;ve received your request for <strong>{result.propertyName}</strong>. These dates are not booked yet.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-cream p-5 text-left text-sm">
            <dt className="text-gray-500">Check-in</dt>
            <dd className="text-right font-medium text-brand-ink">{prettyDate(result.checkIn)}</dd>
            <dt className="text-gray-500">Check-out</dt>
            <dd className="text-right font-medium text-brand-ink">{prettyDate(result.checkOut)}</dd>
            <dt className="text-gray-500">Guests</dt>
            <dd className="text-right font-medium text-brand-ink">{result.guests}</dd>
            <dt className="text-gray-500">{result.nights} night{result.nights === 1 ? "" : "s"}, quoted total</dt>
            <dd className="text-right text-lg font-semibold text-brand-ink">{rupees(result.quote)}</dd>
            <dt className="text-gray-500">50% advance to confirm</dt>
            <dd className="text-right font-medium text-brand-ink">{rupees(Math.round(result.quote / 2))}</dd>
          </dl>
          <p className="mt-6 font-medium text-brand-dark">We&apos;ll call you to confirm and share payment details (50% advance).</p>
          {result.id && <p className="mt-1 text-xs text-gray-500">Request reference: {result.id}</p>}
          <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <a
              href={whatsappLink(wa)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 font-medium text-white hover:brightness-95"
            >
              <MessageCircle size={18} aria-hidden /> Message us on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                clearDates();
                setMessage("");
              }}
              className="rounded-full border border-gray-300 px-6 py-3 font-medium text-brand-ink hover:bg-cream"
            >
              Make another request
            </button>
          </div>
        </div>
      </div>
    );
  }

  const months = [view, shiftMonth(view, 1)];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
      {/* Calendar */}
      <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-medium text-brand-ink">
              <CalendarDays size={18} aria-hidden />
              {checkIn && checkOut
                ? `${prettyDate(checkIn)} → ${prettyDate(checkOut)} · ${nights} night${nights === 1 ? "" : "s"}`
                : choosingCheckOut
                  ? "Now choose your check-out date"
                  : "Choose your check-in date"}
            </p>
            <p className="mt-0.5 text-xs text-gray-500">Check-in and check-out at 11:00 AM. Up to {MAX_NIGHTS} nights.</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              aria-label="Previous month"
              disabled={!canPrev}
              onClick={() => setView((v) => shiftMonth(v, -1))}
              className="rounded-full p-2 hover:bg-gray-100 disabled:opacity-30"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              aria-label="Next month"
              disabled={!canNext}
              onClick={() => setView((v) => shiftMonth(v, 1))}
              className="rounded-full p-2 hover:bg-gray-100 disabled:opacity-30"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        {loading && !avail && (
          <div className="flex h-72 items-center justify-center text-sm text-gray-500" role="status">
            <Loader2 size={18} aria-hidden className="mr-2 animate-spin" /> Loading availability…
          </div>
        )}

        {loadError && !avail && (
          <div className="flex h-72 flex-col items-center justify-center gap-3 text-center" role="alert">
            <p className="max-w-sm text-sm text-gray-600">
              {loadError} You can still message us on WhatsApp to check dates.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={load} className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">
                <RotateCcw size={14} aria-hidden /> Try again
              </button>
              <a
                href={whatsappLink(`Hi AeraLiving, I'd like to check availability for ${name}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-medium text-white"
              >
                WhatsApp us
              </a>
            </div>
          </div>
        )}

        {avail && (
          <div className="mt-5 grid grid-cols-1 gap-8 md:grid-cols-2">
            {months.map((first) => {
              const [y, m] = first.split("-").map(Number);
              const lead = weekday(first);
              const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
              const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => addDays(first, i))];
              return (
                <div key={first}>
                  <p className="mb-3 text-center font-serif text-xl font-semibold text-brand-ink" aria-hidden="true">
                    {MONTH_NAMES[m - 1]} {y}
                  </p>
                  <table className="w-full table-fixed border-collapse text-center text-sm">
                    <caption className="sr-only">
                      {MONTH_NAMES[m - 1]} {y}
                    </caption>
                    <thead>
                      <tr>
                        {WEEKDAYS.map((d, i) => (
                          <th key={d} scope="col" className="pb-2 text-xs font-medium text-gray-400">
                            <abbr title={WEEKDAY_NAMES[i]} className="no-underline">{d}</abbr>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: Math.ceil(cells.length / 7) }, (_, row) => (
                        <tr key={row}>
                          {cells.slice(row * 7, row * 7 + 7).map((d, col) => {
                            if (!d) return <td key={`e${col}`} />;
                            const past = d < minDate;
                            const taken = !past && nightBlocked(d);
                            const isIn = d === checkIn;
                            const isOut = d === checkOut;
                            const inRange = !!checkIn && !!checkOut && d > checkIn && d < checkOut;
                            const selectable = choosingCheckOut ? validCheckOut(d) || canCheckIn(d) : canCheckIn(d);
                            const checkoutOnly = choosingCheckOut && validCheckOut(d) && taken;
                            let cls = "text-brand-ink hover:bg-brand-soft";
                            if (isIn || isOut) cls = "bg-brand-dark text-white";
                            else if (inRange) cls = "bg-brand-soft text-brand-dark";
                            else if (checkoutOnly) cls = "text-brand-ink hover:bg-brand-soft ring-1 ring-inset ring-brand/30";
                            else if (past) cls = "text-gray-300";
                            else if (taken) cls = "text-gray-300 line-through";
                            const status = isIn
                              ? ", check-in"
                              : isOut
                                ? ", check-out"
                                : past
                                  ? ", past"
                                  : checkoutOnly
                                    ? ", available for check-out only"
                                    : taken
                                      ? ", booked"
                                      : "";
                            return (
                              <td key={d} className="p-0.5">
                                <button
                                  type="button"
                                  disabled={!selectable}
                                  onClick={() => pick(d)}
                                  aria-pressed={isIn || isOut}
                                  aria-label={`${WEEKDAY_NAMES[weekday(d)]} ${prettyDate(d)}${status}`}
                                  className={`mx-auto flex aspect-square w-full max-w-[44px] items-center justify-center rounded-full text-sm transition disabled:cursor-not-allowed ${cls}`}
                                >
                                  {Number(d.slice(8))}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}

        {avail && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 text-xs text-gray-500">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-3 w-3 rounded-full bg-brand-dark" /> Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="text-gray-300 line-through">12</span> Booked
              </span>
            </div>
            {(checkIn || checkOut) && (
              <button type="button" onClick={clearDates} className="font-medium text-brand-dark underline">
                Clear dates
              </button>
            )}
          </div>
        )}
      </div>

      {/* Request form */}
      <form onSubmit={submit} noValidate className="relative rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
        <p className="font-serif text-3xl font-semibold text-brand-ink">
          {rupees(price)} <span className="font-sans text-sm font-normal text-gray-500">/ night</span>
        </p>

        <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-gray-200 text-sm">
          <div className="border-r border-gray-200 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Check-in</p>
            <p className={checkIn ? "mt-0.5 font-medium text-brand-ink" : "mt-0.5 text-gray-400"}>{checkIn ? prettyDate(checkIn) : "Add date"}</p>
          </div>
          <div className="p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Check-out</p>
            <p className={checkOut ? "mt-0.5 font-medium text-brand-ink" : "mt-0.5 text-gray-400"}>{checkOut ? prettyDate(checkOut) : "Add date"}</p>
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="bk-guests" className="label">Guests</label>
          <select id="bk-guests" className="field" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
            {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "guest" : "guests"}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 rounded-xl bg-cream p-4 text-sm" aria-live="polite">
          {nights > 0 ? (
            <>
              {(quote?.groups ?? [{ label: "Standard", price, count: nights }]).map((g) => (
                <div key={g.label + g.price} className="flex justify-between gap-3 text-gray-600">
                  <span>
                    {rupees(g.price)} × {g.count} {g.label === "Standard" ? "" : g.label.toLowerCase() + " "}night{g.count === 1 ? "" : "s"}
                  </span>
                  <span>{rupees(g.price * g.count)}</span>
                </div>
              ))}
              {quote && quote.discount > 0 && (
                <div className="flex justify-between gap-3 text-emerald-700">
                  <span>{quote.discountPercent}% long-stay discount</span>
                  <span>− {rupees(quote.discount)}</span>
                </div>
              )}
              <div className="mt-2 flex justify-between gap-3 border-t border-black/5 pt-2 font-semibold text-brand-ink">
                <span>Estimated total</span>
                <span>{rupees(total)}</span>
              </div>
              <p className="mt-1 text-xs text-gray-500">50% advance ({rupees(Math.round(total / 2))}) confirms the booking.</p>
            </>
          ) : (
            <p className="text-gray-500">Select your dates to see the total.</p>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="bk-name" className="label">Full name</label>
            <input id="bk-name" className="field" required maxLength={80} autoComplete="name" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="bk-phone" className="label">Phone (we&apos;ll call to confirm)</label>
            <input
              id="bk-phone"
              className="field"
              type="tel"
              inputMode="tel"
              required
              maxLength={30}
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="bk-email" className="label">Email (optional)</label>
            <input id="bk-email" className="field" type="email" maxLength={120} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="bk-message" className="label">Message (optional)</label>
            <textarea
              id="bk-message"
              rows={3}
              maxLength={1000}
              className="field resize-y"
              placeholder="Arrival time, special requests…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
        </div>

        {/* Honeypot: hidden from people, bots tend to fill it in. */}
        <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
          <label htmlFor="bk-website">Website</label>
          <input id="bk-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !avail}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-dark px-6 py-3.5 font-medium text-white transition hover:bg-brand disabled:opacity-60"
        >
          {busy && <Loader2 size={18} aria-hidden className="animate-spin" />}
          {busy ? "Sending request…" : "Request to book"}
        </button>
        <p className="mt-3 text-center text-xs text-gray-500">You won&apos;t be charged now. We&apos;ll call you to confirm.</p>
      </form>
    </div>
  );
}
