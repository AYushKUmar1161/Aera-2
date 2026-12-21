import { getProperties, listBlocks, listBookings, listExpenses, listIncome, listInvoices, propertyName } from "./data";
import { monthsBetween, nextMonthStart } from "./dates";
import { ledgerOf } from "./ledger";
import { inPeriod, summarize } from "./stats";
import { PAYMENT_KINDS, SOURCE_LABELS } from "./types";
import { REGISTER_HEADER, registerRow, registerStays } from "./register";

export type Range = { from: string; to: string; label: string };

export async function loadReportData() {
  const [properties, bookings, allBookings, blocks, expenses, income, invoices] = await Promise.all([
    getProperties(),
    listBookings(),
    listBookings({ includeCancelled: true }),
    listBlocks(),
    listExpenses(),
    listIncome(),
    listInvoices(),
  ]);
  return { properties, bookings, allBookings, blocks, expenses, income, invoices };
}
export type ReportData = Awaited<ReturnType<typeof loadReportData>>;

/** Income, expenses and profit for each property, plus a "General" row for costs not tied to one. */
export function profitByProperty(d: ReportData, r: Range) {
  const rows = d.properties.map((p) => {
    const s = summarize({
      from: r.from,
      to: r.to,
      bookings: d.bookings.filter((b) => b.propertySlug === p.slug),
      blocks: d.blocks.filter((b) => b.propertySlug === p.slug),
      expenses: d.expenses.filter((e) => e.propertySlug === p.slug),
      income: d.income.filter((i) => i.propertySlug === p.slug),
      properties: [p],
    });
    return { slug: p.slug, name: p.name, nights: s.nightsSold, occupancy: s.occupancy, revenue: s.revenue, other: s.otherIncome, expenses: s.expenses, profit: s.profit };
  });
  const genExp = d.expenses.filter((e) => e.propertySlug === "general" && inPeriod(e.date, r.from, r.to)).reduce((s, e) => s + e.amount, 0);
  const genInc = d.income.filter((i) => i.propertySlug === "general" && inPeriod(i.date, r.from, r.to)).reduce((s, i) => s + i.amount, 0);
  const general = { slug: "general", name: "General (shared costs)", nights: 0, occupancy: 0, revenue: 0, other: genInc, expenses: genExp, profit: genInc - genExp };
  const all = [...rows, general];
  const total = all.reduce(
    (t, x) => ({ ...t, nights: t.nights + x.nights, revenue: t.revenue + x.revenue, other: t.other + x.other, expenses: t.expenses + x.expenses, profit: t.profit + x.profit }),
    { slug: "total", name: "Total", nights: 0, occupancy: 0, revenue: 0, other: 0, expenses: 0, profit: 0 },
  );
  return { rows, general, total };
}

/** GST collected on invoices (sent or paid), month by month, by issue date. */
export function gstByMonth(d: ReportData, r: Range) {
  const issued = d.invoices.filter((i) => i.status !== "draft" && inPeriod(i.issueDate, r.from, r.to));
  const months = monthsBetween(issued.length ? issued.map((i) => i.issueDate).sort()[0].slice(0, 7) + "-01" : r.from, r.to, 60);
  const rows = months
    .map((m) => {
      const [y, mo] = m.split("-").map(Number);
      const list = issued.filter((i) => inPeriod(i.issueDate, m, nextMonthStart(y, mo)));
      const taxable = list.reduce((s, i) => s + i.subtotal, 0);
      const tax = list.reduce((s, i) => s + i.tax, 0);
      return { month: m.slice(0, 7), count: list.length, taxable, cgst: tax / 2, sgst: tax / 2, tax, total: list.reduce((s, i) => s + i.total, 0) };
    })
    .filter((x) => x.count > 0);
  const drafts = d.invoices.filter((i) => i.status === "draft" && inPeriod(i.issueDate, r.from, r.to)).length;
  return { rows, drafts, issued };
}

/** Every payment, refund and deposit dated inside the period. */
export function paymentsIn(d: ReportData, r: Range) {
  return d.allBookings
    .flatMap((b) => ledgerOf(b).map((p) => ({ ...p, guest: b.guestName, property: propertyName(b.propertySlug), bookingCheckIn: b.checkIn })))
    .filter((p) => inPeriod(p.date, r.from, r.to))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function receivedByMethod(d: ReportData, r: Range) {
  const map = new Map<string, number>();
  for (const p of paymentsIn(d, r)) {
    const sign = p.kind === "payment" ? 1 : p.kind === "refund" ? -1 : 0;
    if (!sign) continue;
    const k = p.method || "Not recorded";
    map.set(k, (map.get(k) ?? 0) + sign * p.amount);
  }
  return [...map.entries()].map(([method, amount]) => ({ method, amount })).sort((a, b) => b.amount - a.amount);
}

/* ---------- CSV (opens in Excel and Google Sheets) ---------- */

function cell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Stop spreadsheet formulas from running when the file is opened.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? "'" + s : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: unknown[][]): string {
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export const CSV_TYPES = {
  bookings: "Bookings",
  payments: "Payments",
  expenses: "Expenses",
  income: "Other income",
  invoices: "Invoices",
  gst: "GST by month",
  profit: "Profit by property",
  register: "Guest register",
} as const;
export type CsvType = keyof typeof CSV_TYPES;

export function buildCsv(type: CsvType, d: ReportData, r: Range): unknown[][] {
  const round = (n: number) => Math.round(n * 100) / 100;
  switch (type) {
    case "register":
      return [REGISTER_HEADER, ...registerStays(d.allBookings, r.from, r.to).map((b, i) => registerRow(b, i, propertyName))];
    case "bookings":
      return [
        ["Check-in", "Check-out", "Nights", "Guest", "Phone", "Email", "Guests", "Property", "Channel", "Status", "Amount", "Paid", "Due", "Deposit held", "Notes"],
        ...d.allBookings
          .filter((b) => inPeriod(b.checkIn, r.from, r.to))
          .map((b) => [b.checkIn, b.checkOut, b.nights, b.guestName, b.phone, b.email, b.guests, propertyName(b.propertySlug), SOURCE_LABELS[b.source] ?? b.source, b.status, b.amount, b.amountPaid, Math.max(0, b.amount - b.amountPaid), b.depositHeld ?? 0, b.notes]),
      ];
    case "payments":
      return [
        ["Date", "Type", "Amount", "Method", "Guest", "Property", "Stay starts", "Note"],
        ...paymentsIn(d, r).map((p) => [p.date, PAYMENT_KINDS.find((k) => k.key === p.kind)?.label ?? p.kind, p.kind === "refund" || p.kind === "deposit_return" ? -p.amount : p.amount, p.method, p.guest, p.property, p.bookingCheckIn, p.note]),
      ];
    case "expenses":
      return [
        ["Date", "Amount", "Category", "Paid to", "Property", "Method", "Paid by", "Notes", "Receipt"],
        ...d.expenses.filter((e) => inPeriod(e.date, r.from, r.to)).map((e) => [e.date, e.amount, e.category, e.merchant, propertyName(e.propertySlug), e.paymentMethod, e.paidBy, e.notes, e.hasReceipt ? "Yes" : "No"]),
      ];
    case "income":
      return [["Date", "Amount", "Description", "Property"], ...d.income.filter((i) => inPeriod(i.date, r.from, r.to)).map((i) => [i.date, i.amount, i.description, propertyName(i.propertySlug)])];
    case "invoices":
      return [
        ["Number", "Issue date", "Due date", "Billed to", "Phone", "Email", "Status", "Taxable value", "GST %", "CGST", "SGST", "Total"],
        ...d.invoices
          .filter((i) => inPeriod(i.issueDate, r.from, r.to))
          .sort((a, b) => a.issueDate.localeCompare(b.issueDate))
          .map((i) => [i.number, i.issueDate, i.dueDate, i.billTo.name, i.billTo.phone, i.billTo.email, i.status, i.subtotal, i.gstPercent, round(i.tax / 2), round(i.tax / 2), i.total]),
      ];
    case "gst": {
      const g = gstByMonth(d, r);
      return [["Month", "Invoices", "Taxable value", "CGST", "SGST", "Total GST", "Invoice total"], ...g.rows.map((x) => [x.month, x.count, round(x.taxable), round(x.cgst), round(x.sgst), round(x.tax), round(x.total)])];
    }
    case "profit": {
      const p = profitByProperty(d, r);
      return [
        ["Property", "Nights sold", "Occupancy %", "Booking revenue", "Other income", "Expenses", "Profit"],
        ...[...p.rows, p.general, p.total].map((x) => [x.name, x.nights, x.slug === "general" || x.slug === "total" ? "" : x.occupancy, x.revenue, x.other, x.expenses, x.profit]),
      ];
    }
  }
}

/* ------------------------------------------------------------------ performance reports */

/** Bookings, nights and revenue by where the booking came from (by check-in in the period). */
export function bySource(d: ReportData, r: Range) {
  const arriving = d.bookings.filter((b) => inPeriod(b.checkIn, r.from, r.to));
  const total = arriving.reduce((s, b) => s + b.amount, 0) || 1;
  const map = new Map<string, { bookings: number; nights: number; revenue: number }>();
  for (const b of arriving) {
    const x = map.get(b.source) ?? { bookings: 0, nights: 0, revenue: 0 };
    x.bookings++;
    x.nights += b.nights;
    x.revenue += b.amount;
    map.set(b.source, x);
  }
  return [...map.entries()]
    .map(([source, x]) => ({ source, label: SOURCE_LABELS[source] ?? source, ...x, share: Math.round((x.revenue / total) * 100), adr: x.nights ? Math.round(x.revenue / x.nights) : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
}

/** Average daily rate (per night sold) and revenue per available night, per property. */
export function rateReport(d: ReportData, r: Range) {
  // "All time": count from the first check-in to the last check-out instead of a 100-year window.
  const day = (x: string) => Date.parse(x + "T00:00:00Z") / 86_400_000;
  let spanDays = day(r.to) - day(r.from);
  if (spanDays > 3700) {
    const starts = d.bookings.map((b) => b.checkIn).sort();
    const ends = d.bookings.map((b) => b.checkOut).sort();
    spanDays = starts.length ? Math.max(1, day(ends[ends.length - 1]) - day(starts[0])) : 0;
  }
  return d.properties
    .filter((p) => p.active)
    .map((p) => {
      const mine = d.bookings.filter((b) => b.propertySlug === p.slug && inPeriod(b.checkIn, r.from, r.to));
      const revenue = mine.reduce((s, b) => s + b.amount, 0);
      const nights = mine.reduce((s, b) => s + b.nights, 0);
      return { slug: p.slug, name: p.name, revenue, nights, adr: nights ? Math.round(revenue / nights) : 0, revpar: spanDays ? Math.round(revenue / spanDays) : 0 };
    });
}

/** How far ahead guests book: days from booking to arrival. */
export function leadTime(d: ReportData, r: Range) {
  const arriving = d.bookings.filter((b) => inPeriod(b.checkIn, r.from, r.to) && b.createdAt);
  const days = arriving.map((b) => Math.max(0, Math.round((Date.parse(b.checkIn + "T00:00:00+05:30") - Date.parse(b.createdAt)) / 86_400_000)));
  const buckets = [
    { label: "Same or next day", test: (n: number) => n <= 1 },
    { label: "2 to 7 days", test: (n: number) => n >= 2 && n <= 7 },
    { label: "8 to 30 days", test: (n: number) => n >= 8 && n <= 30 },
    { label: "More than 30 days", test: (n: number) => n > 30 },
  ].map((x) => ({ label: x.label, count: days.filter(x.test).length }));
  const avg = days.length ? Math.round(days.reduce((s, n) => s + n, 0) / days.length) : 0;
  const sorted = [...days].sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  return { avg, median, count: days.length, buckets };
}

/** Cancelled bookings among those due to arrive in the period. */
export function cancellations(d: ReportData, r: Range) {
  const due = d.allBookings.filter((b) => inPeriod(b.checkIn, r.from, r.to));
  const cancelled = due.filter((b) => b.status === "cancelled");
  return {
    total: due.length,
    cancelled: cancelled.length,
    rate: due.length ? Math.round((cancelled.length / due.length) * 100) : 0,
    lost: cancelled.reduce((s, b) => s + b.amount, 0),
    kept: cancelled.reduce((s, b) => s + b.amountPaid, 0),
    bySource: [...new Set(cancelled.map((b) => b.source))].map((src) => ({ label: SOURCE_LABELS[src] ?? src, count: cancelled.filter((b) => b.source === src).length })),
  };
}
