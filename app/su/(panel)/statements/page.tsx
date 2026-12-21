import { requireSu } from "@/lib/auth";
import { getBusiness, getProperties, listBlocks, listBookings, listExpenses, listIncome } from "@/lib/data";
import { fmtDate, monthStart, nextMonthStart, nightsInside, today } from "@/lib/dates";
import { inr } from "@/lib/format";
import { summarize } from "@/lib/stats";
import { FilterSelect } from "@/components/su/client";
import { DbError, Empty, PageHeader } from "@/components/su/ui";
import { PrintButton } from "../invoices/[id]/PrintButton";

export const dynamic = "force-dynamic";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function monthOptions(): { value: string; label: string }[] {
  const [y, m] = today().split("-").map(Number);
  const out: { value: string; label: string }[] = [];
  for (let i = -1; i < 24; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push({ value: d.toISOString().slice(0, 7), label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` });
  }
  return out;
}

export default async function StatementsPage({ searchParams }: { searchParams: Promise<{ month?: string; property?: string }> }) {
  await requireSu("money");
  const sp = await searchParams;
  const months = monthOptions();
  const month = months.some((o) => o.value === sp.month) ? sp.month! : months[1].value; // default: last month
  const [y, m] = month.split("-").map(Number);
  const from = monthStart(y, m);
  const to = nextMonthStart(y, m);
  const label = `${MONTHS[m - 1]} ${y}`;
  try {
    const [properties, bookings, blocks, expenses, income, business] = await Promise.all([getProperties(), listBookings(), listBlocks(), listExpenses(), listIncome(), getBusiness()]);
    const slug = properties.some((p) => p.slug === sp.property) ? sp.property! : properties[0]?.slug;
    const p = properties.find((x) => x.slug === slug)!;
    const mine = <T extends { propertySlug: string }>(list: T[]) => list.filter((x) => x.propertySlug === slug);
    const stays = mine(bookings).filter((b) => b.checkIn >= from && b.checkIn < to).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    const myIncome = mine(income).filter((i) => i.date >= from && i.date < to);
    const myExpenses = mine(expenses).filter((e) => e.date >= from && e.date < to).sort((a, b) => a.date.localeCompare(b.date));
    const shared = expenses.filter((e) => e.propertySlug === "general" && e.date >= from && e.date < to).reduce((s, e) => s + e.amount, 0);
    const s = summarize({ from, to, bookings: mine(bookings), blocks: mine(blocks), expenses: myExpenses, income: myIncome, properties: [p] });
    const nightsInMonth = mine(bookings).reduce((n, b) => n + nightsInside(b.checkIn, b.checkOut, from, to), 0);
    const rows: [string, string][] = [
      ["Booking revenue", inr(s.revenue)],
      ["Other income", inr(s.otherIncome)],
      ["Expenses", `– ${inr(s.expenses)}`],
    ];
    return (
      <>
        <PageHeader title="Owner statements" subtitle="One page per property per month: what came in, what went out, and the profit.">
          <span className="no-print contents">
            <FilterSelect name="property" label="Property" value={slug} options={properties.map((x) => ({ value: x.slug, label: x.name }))} />
            <FilterSelect name="month" label="Month" value={month} options={months} />
            <PrintButton />
          </span>
        </PageHeader>

        <article className="card mx-auto max-w-3xl p-8 print:max-w-none print:border-0 print:p-0 print:shadow-none">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-5">
            <div>
              <p className="su-eyebrow">Owner statement</p>
              <h2 className="font-serif text-4xl font-semibold text-stone-900">{p.name}</h2>
              <p className="mt-1 text-sm text-stone-500">{label} · {fmtDate(from)} to {fmtDate(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10))}</p>
            </div>
            <div className="text-right text-xs text-stone-500">
              <p className="font-medium text-stone-900">{business.legalName || business.name}</p>
              <p>{business.address}</p>
              {business.gstin && <p>GSTIN {business.gstin}</p>}
            </div>
          </header>

          <section className="grid grid-cols-2 gap-4 border-b border-stone-200 py-5 sm:grid-cols-4">
            {[
              ["Profit", inr(s.profit)],
              ["Occupancy", `${s.occupancy}%`],
              ["Nights sold", String(nightsInMonth)],
              ["Avg per night", s.nightsSold ? inr(Math.round(s.revenue / Math.max(1, stays.reduce((n, b) => n + b.nights, 0)))) : "–"],
            ].map(([k, v]) => (
              <div key={k}>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-stone-500">{k}</p>
                <p className={`mt-1 font-serif text-3xl font-semibold ${k === "Profit" && s.profit < 0 ? "text-red-700" : "text-stone-900"}`}>{v}</p>
              </div>
            ))}
          </section>

          <section className="py-5">
            <h3 className="mb-2 font-serif text-xl font-semibold text-stone-900">Stays arriving in {MONTHS[m - 1]}</h3>
            {stays.length ? (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-stone-500"><tr><th className="py-1.5 font-medium">Guest</th><th className="font-medium">Dates</th><th className="text-right font-medium">Nights</th><th className="text-right font-medium">Amount</th><th className="text-right font-medium">Paid</th></tr></thead>
                <tbody className="divide-y divide-stone-100">
                  {stays.map((b) => (
                    <tr key={b.id}>
                      <td className="py-1.5 text-stone-900">{b.guestName}</td>
                      <td className="text-stone-600">{fmtDate(b.checkIn, false)} – {fmtDate(b.checkOut, false)}</td>
                      <td className="text-right text-stone-600">{b.nights}</td>
                      <td className="text-right text-stone-900">{inr(b.amount)}</td>
                      <td className={`text-right ${b.amountPaid < b.amount ? "text-amber-700" : "text-stone-600"}`}>{inr(b.amountPaid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Empty>No stays arrived this month.</Empty>
            )}
          </section>

          {myIncome.length > 0 && (
            <section className="border-t border-stone-200 py-5">
              <h3 className="mb-2 font-serif text-xl font-semibold text-stone-900">Other income</h3>
              <ul className="divide-y divide-stone-100 text-sm">
                {myIncome.map((i) => <li key={i.id} className="flex justify-between py-1.5"><span className="text-stone-700">{fmtDate(i.date, false)} · {i.description}</span><span className="text-stone-900">{inr(i.amount)}</span></li>)}
              </ul>
            </section>
          )}

          <section className="border-t border-stone-200 py-5">
            <h3 className="mb-2 font-serif text-xl font-semibold text-stone-900">Expenses</h3>
            {myExpenses.length ? (
              <ul className="divide-y divide-stone-100 text-sm">
                {myExpenses.map((e) => <li key={e.id} className="flex justify-between gap-3 py-1.5"><span className="text-stone-700">{fmtDate(e.date, false)} · {e.category}{e.merchant ? ` · ${e.merchant}` : ""}</span><span className="text-stone-900">{inr(e.amount)}</span></li>)}
              </ul>
            ) : (
              <Empty>No expenses for this property this month.</Empty>
            )}
          </section>

          <section className="border-t-2 border-stone-900 pt-4">
            <dl className="ml-auto max-w-xs space-y-1 text-sm">
              {rows.map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-stone-600">{k}</dt><dd className="text-stone-900">{v}</dd></div>)}
              <div className="flex justify-between border-t border-stone-200 pt-2 font-serif text-xl font-semibold"><dt>Profit</dt><dd className={s.profit < 0 ? "text-red-700" : "text-stone-900"}>{inr(s.profit)}</dd></div>
            </dl>
            <p className="mt-5 text-xs text-stone-500">
              Money is counted in the month guests arrive. {shared ? `Shared costs not tied to one property (${inr(shared)} this month) are not included.` : ""} Collected so far: {inr(s.collected)} of {inr(s.revenue)}.
            </p>
          </section>
        </article>
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Owner statements" />
        <DbError error={err} />
      </>
    );
  }
}
