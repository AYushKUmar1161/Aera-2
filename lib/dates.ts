// All dates are plain "YYYY-MM-DD" strings in India time. Stays use check-in (inclusive)
// and check-out (exclusive): a stay 10 -> 13 uses the nights of the 10th, 11th and 12th.

const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date + "T00:00:00Z") + days * DAY_MS).toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(checkOut + "T00:00:00Z") - Date.parse(checkIn + "T00:00:00Z")) / DAY_MS);
}

/** Every night of a stay, as dates. */
export function stayNights(checkIn: string, checkOut: string): string[] {
  const out: string[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Ranges [aStart, aEnd) and [bStart, bEnd) share at least one night. */
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Number of nights of [start, end) that fall inside [from, to). */
export function nightsInside(start: string, end: string, from: string, to: string): number {
  const s = start > from ? start : from;
  const e = end < to ? end : to;
  return s < e ? nightsBetween(s, e) : 0;
}

export function monthStart(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

export function nextMonthStart(year: number, month: number): string {
  return month === 12 ? monthStart(year + 1, 1) : monthStart(year, month + 1);
}

export function fmtDate(date: string | undefined | null, withYear = true): string {
  if (!date || !isDate(date)) return "—";
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? " " + y : ""}`;
}

export function fmtDateTime(iso: string | undefined | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function monthLabel(date: string): string {
  const [y, m] = date.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

export type PeriodKey = "this-month" | "last-month" | "next-month" | "this-year" | "last-12" | "all";

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "next-month", label: "Next month" },
  { key: "last-12", label: "Last 12 months" },
  { key: "this-year", label: "This year" },
  { key: "all", label: "All time" },
];

/** A period as [from, to) dates. */
export function periodRange(key: string | undefined): { key: PeriodKey; from: string; to: string; label: string } {
  const t = today();
  const [y, m] = t.split("-").map(Number);
  const found = PERIODS.find((p) => p.key === key) ?? PERIODS[0];
  switch (found.key) {
    case "last-month": {
      const py = m === 1 ? y - 1 : y;
      const pm = m === 1 ? 12 : m - 1;
      return { ...found, from: monthStart(py, pm), to: monthStart(y, m) };
    }
    case "next-month": {
      const from = nextMonthStart(y, m);
      const [ny, nm] = from.split("-").map(Number);
      return { ...found, from, to: nextMonthStart(ny, nm) };
    }
    case "this-year":
      return { ...found, from: `${y}-01-01`, to: `${y + 1}-01-01` };
    case "last-12": {
      const fy = m === 12 ? y : y - 1;
      const fm = m === 12 ? 1 : m + 1;
      return { ...found, from: monthStart(fy, fm), to: nextMonthStart(y, m) };
    }
    case "all":
      return { ...found, from: "2000-01-01", to: "2100-01-01" };
    default:
      return { ...found, from: monthStart(y, m), to: nextMonthStart(y, m) };
  }
}

/** The month starts from `from` up to (not including) `to`, at most `limit` of them (latest kept). */
export function monthsBetween(from: string, to: string, limit = 24): string[] {
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number);
  for (let d = monthStart(y, m); d < to; ) {
    out.push(d);
    d = nextMonthStart(y, m);
    [y, m] = d.split("-").map(Number);
  }
  return out.slice(-limit);
}
