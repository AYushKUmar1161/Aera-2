import { BedDouble, CircleDollarSign, Clock, IndianRupee, Percent, Wallet } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getProperties, listBlocks, listBookings, listExpenses, listIncome, propertyName } from "@/lib/data";
import { addDays, fmtDate, PERIODS, periodRange, today } from "@/lib/dates";
import { inr } from "@/lib/format";
import { groupSum, inPeriod, monthlySeries, summarize } from "@/lib/stats";
import { SOURCE_LABELS } from "@/lib/types";
import { Bars, TrendChart } from "@/components/su/charts";
import { FilterSelect } from "@/components/su/client";
import { DbError, Empty, PageHeader, Section, StatCard, StatusBadge } from "@/components/su/ui";
import { IncomePanel, PayButton } from "./RevenueClient";

export const dynamic = "force-dynamic";

export default async function RevenuePage({ searchParams }: { searchParams: Promise<{ period?: string; property?: string }> }) {
  await requireSu("money");
  const sp = await searchParams;
  const range = periodRange(sp.period ?? "this-month");
  try {
    const properties = await getProperties();
    const property = properties.some((p) => p.slug === sp.property) ? sp.property! : "all";
    const scope = property === "all" ? properties : properties.filter((p) => p.slug === property);
    const [bookings, blocks, expenses, income] = await Promise.all([
      listBookings({ property }),
      listBlocks({ property }),
      listExpenses({ property }),
      listIncome({ property }),
    ]);
    const s = summarize({ from: range.from, to: range.to, bookings, blocks, expenses, income, properties: scope });
    const t = today();
    const series = monthlySeries({ from: addDays(t, -365), to: addDays(t, 62), bookings, expenses, income, limit: 14 });
    const arriving = bookings.filter((b) => inPeriod(b.checkIn, range.from, range.to));
    const byProperty = groupSum(arriving, (b) => propertyName(b.propertySlug), (b) => b.amount);
    const bySource = groupSum(arriving, (b) => SOURCE_LABELS[b.source] ?? b.source, (b) => b.amount);
    const periodIncome = income.filter((i) => inPeriod(i.date, range.from, range.to));

    return (
      <>
        <PageHeader title="Revenue" subtitle="Money is counted by check-in date. Cancelled bookings are left out.">
          <FilterSelect name="property" label="Property" value={property} options={[{ value: "all", label: "All properties" }, ...properties.map((p) => ({ value: p.slug, label: p.name }))]} />
          <FilterSelect name="period" label="Period" value={range.key} options={PERIODS.map((p) => ({ value: p.key, label: p.label }))} />
        </PageHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard icon={IndianRupee} label="Booking revenue" value={inr(s.revenue)} hint={`${s.bookings} booking${s.bookings === 1 ? "" : "s"}`} />
          <StatCard icon={Wallet} label="Collected" value={inr(s.collected)} tone="blue" />
          <StatCard icon={Clock} label="Still to collect" value={inr(s.due)} tone={s.due > 0 ? "amber" : "gray"} />
          <StatCard icon={CircleDollarSign} label="Other income" value={inr(s.otherIncome)} tone="gray" />
          <StatCard icon={BedDouble} label="Average per night" value={inr(s.avgNightly)} hint={`${s.nightsSold} nights sold`} tone="gray" />
          <StatCard icon={Percent} label="Occupancy" value={`${s.occupancy}%`} hint={`${s.blockedShare}% blocked`} tone="gray" />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Section title="Income and expenses by month" className="lg:col-span-2">
            {series.some((m) => m.revenue || m.expenses) ? <TrendChart series={series} /> : <Empty>No income or expenses recorded yet.</Empty>}
          </Section>
          <Section title="Profit">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-stone-500">Booking revenue</dt><dd>{inr(s.revenue)}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Other income</dt><dd>{inr(s.otherIncome)}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Expenses</dt><dd className="text-amber-700">− {inr(s.expenses)}</dd></div>
              <div className="flex justify-between border-t border-stone-100 pt-2 font-semibold"><dt>Net profit</dt><dd className={s.profit < 0 ? "text-red-700" : "text-brand-dark"}>{inr(s.profit)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-stone-400">{range.label} · {fmtDate(range.from)} to {fmtDate(addDays(range.to, -1))}</p>
          </Section>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Section title="By property">{byProperty.length ? <Bars rows={byProperty.map((r) => ({ label: r.key, value: r.value }))} /> : <Empty>No bookings in this period.</Empty>}</Section>
          <Section title="By booking channel">{bySource.length ? <Bars color="#9ba896" rows={bySource.map((r) => ({ label: r.key, value: r.value }))} /> : <Empty>No bookings in this period.</Empty>}</Section>
        </div>

        <Section title={`Bookings arriving · ${range.label.toLowerCase()}`} className="mt-4">
          {arriving.length ? (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 text-left text-xs text-stone-400">
                    <th className="px-5 py-2 font-medium">Guest</th>
                    <th className="py-2 font-medium">Property</th>
                    <th className="py-2 font-medium">Stay</th>
                    <th className="py-2 font-medium">Channel</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                    <th className="py-2 text-right font-medium">Due</th>
                    <th className="px-5 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {arriving.map((b) => (
                    <tr key={b.id} className="border-b border-stone-50 last:border-0">
                      <td className="px-5 py-2.5 font-medium text-stone-900">{b.guestName}</td>
                      <td className="py-2.5 text-stone-600">{propertyName(b.propertySlug)}</td>
                      <td className="py-2.5 text-stone-600">{fmtDate(b.checkIn, false)} – {fmtDate(b.checkOut, false)} <span className="text-stone-400">({b.nights}n)</span></td>
                      <td className="py-2.5 text-stone-600">{SOURCE_LABELS[b.source] ?? b.source}</td>
                      <td className="py-2.5 text-right">{inr(b.amount)}</td>
                      <td className="py-2.5 text-right">{b.amount > b.amountPaid ? <PayButton booking={b} /> : <span className="text-emerald-700">Paid</span>}</td>
                      <td className="px-5 py-2.5"><StatusBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No bookings arrive in this period.</Empty>
          )}
        </Section>

        <IncomePanel
          rows={periodIncome.map((i) => ({ id: i.id, date: i.date, amount: i.amount, description: i.description, property: propertyName(i.propertySlug) }))}
          properties={properties.map((p) => ({ slug: p.slug, name: p.name }))}
        />
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Revenue" /><DbError error={err} /></>);
  }
}
