import { addDays, monthsBetween, nextMonthStart, nightsBetween, nightsInside } from "./dates";
import type { Block, Booking, Expense, Income, PropertyInfo } from "./types";

// Money is counted by check-in date: a booking belongs to the month its guests arrive.
// Occupancy counts each night where it actually falls.

export function inPeriod(date: string, from: string, to: string) {
  return date >= from && date < to;
}

export function summarize(args: {
  from: string;
  to: string;
  bookings: Booking[]; // not cancelled
  blocks: Block[];
  expenses: Expense[];
  income: Income[];
  properties: PropertyInfo[]; // the properties being looked at
}) {
  const { from, to, bookings, blocks, expenses, income, properties } = args;
  const arriving = bookings.filter((b) => inPeriod(b.checkIn, from, to));
  const revenue = arriving.reduce((s, b) => s + b.amount, 0);
  const collected = arriving.reduce((s, b) => s + b.amountPaid, 0);
  const otherIncome = income.filter((i) => inPeriod(i.date, from, to)).reduce((s, i) => s + i.amount, 0);
  const spent = expenses.filter((e) => inPeriod(e.date, from, to)).reduce((s, e) => s + e.amount, 0);
  const nightsSold = bookings.reduce((s, b) => s + nightsInside(b.checkIn, b.checkOut, from, to), 0);
  const blockedNights = blocks.reduce((s, k) => s + nightsInside(k.start, k.end, from, to), 0);

  // For "all time" use the span that actually has bookings, not a 100-year window.
  let spanFrom = from;
  let spanTo = to;
  if (nightsBetween(from, to) > 3700) {
    const starts = bookings.map((b) => b.checkIn).sort();
    const ends = bookings.map((b) => b.checkOut).sort();
    spanFrom = starts[0] ?? from;
    spanTo = ends[ends.length - 1] ?? from;
  }
  const days = Math.max(0, nightsBetween(spanFrom, spanTo));
  const capacity = days * properties.filter((p) => p.active).length;
  const occupancy = capacity > 0 ? Math.round((nightsSold / capacity) * 100) : 0;
  const blockedShare = capacity > 0 ? Math.round((blockedNights / capacity) * 100) : 0;
  const arrivingNights = arriving.reduce((s, b) => s + b.nights, 0);

  return {
    revenue,
    collected,
    due: revenue - collected,
    otherIncome,
    expenses: spent,
    profit: revenue + otherIncome - spent,
    bookings: arriving.length,
    guests: arriving.reduce((s, b) => s + b.guests, 0),
    nightsSold,
    blockedNights,
    capacity,
    occupancy: Math.min(100, occupancy),
    blockedShare: Math.min(100, blockedShare),
    avgNightly: arrivingNights > 0 ? Math.round(revenue / arrivingNights) : 0,
  };
}

export function monthlySeries(args: {
  from: string;
  to: string;
  bookings: Booking[];
  expenses: Expense[];
  income: Income[];
  limit?: number;
}) {
  const months = monthsBetween(args.from, args.to, args.limit ?? 12);
  return months.map((m) => {
    const [y, mo] = m.split("-").map(Number);
    const end = nextMonthStart(y, mo);
    const revenue =
      args.bookings.filter((b) => inPeriod(b.checkIn, m, end)).reduce((s, b) => s + b.amount, 0) +
      args.income.filter((i) => inPeriod(i.date, m, end)).reduce((s, i) => s + i.amount, 0);
    const expenses = args.expenses.filter((e) => inPeriod(e.date, m, end)).reduce((s, e) => s + e.amount, 0);
    const bookings = args.bookings.filter((b) => inPeriod(b.checkIn, m, end)).length;
    return { month: m, revenue, expenses, profit: revenue - expenses, bookings };
  });
}

/** Bookings arriving, leaving and staying on a given day. */
export function dayView(bookings: Booking[], day: string) {
  return {
    arrivals: bookings.filter((b) => b.checkIn === day),
    departures: bookings.filter((b) => b.checkOut === day),
    inHouse: bookings.filter((b) => b.checkIn <= day && b.checkOut > day),
    tomorrowArrivals: bookings.filter((b) => b.checkIn === addDays(day, 1)),
  };
}

export function groupSum<T>(items: T[], key: (t: T) => string, value: (t: T) => number) {
  const map = new Map<string, number>();
  for (const it of items) map.set(key(it), (map.get(key(it)) ?? 0) + value(it));
  return [...map.entries()].map(([k, v]) => ({ key: k, value: v })).sort((a, b) => b.value - a.value);
}
