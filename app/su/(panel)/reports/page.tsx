import { Download } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { addDays, fmtDate, PERIODS, periodRange } from "@/lib/dates";
import { inr } from "@/lib/format";
import { bySource, cancellations, CSV_TYPES, gstByMonth, leadTime, loadReportData, profitByProperty, rateReport, receivedByMethod } from "@/lib/reports";
import { Bars } from "@/components/su/charts";
import { FilterSelect } from "@/components/su/client";
import { DbError, Empty, PageHeader, Section } from "@/components/su/ui";

export const dynamic = "force-dynamic";

const money2 = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monthName = (m: string) => new Date(m + "-01T00:00:00Z").toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  await requireSu("money");
  const sp = await searchParams;
  const range = periodRange(sp.period ?? "this-year");
  try {
    const data = await loadReportData();
    const profit = profitByProperty(data, range);
    const gst = gstByMonth(data, range);
    const methods = receivedByMethod(data, range);
    const sources = bySource(data, range);
    const rates = rateReport(data, range);
    const lead = leadTime(data, range);
    const cancel = cancellations(data, range);
    const gstTotal = gst.rows.reduce((t, x) => ({ taxable: t.taxable + x.taxable, tax: t.tax + x.tax, total: t.total + x.total, count: t.count + x.count }), { taxable: 0, tax: 0, total: 0, count: 0 });
    return (
      <>
        <PageHeader title="Reports" subtitle={`${range.label} · ${fmtDate(range.from)} to ${fmtDate(addDays(range.to, -1))}`}>
          <FilterSelect name="period" label="Period" value={range.key} options={PERIODS.map((p) => ({ value: p.key, label: p.label }))} />
        </PageHeader>

        <Section title="Profit by property">
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-stone-100 text-left text-xs text-stone-400">
                  <th className="px-5 py-2 font-medium">Property</th>
                  <th className="py-2 text-right font-medium">Nights sold</th>
                  <th className="py-2 text-right font-medium">Occupancy</th>
                  <th className="py-2 text-right font-medium">Bookings</th>
                  <th className="py-2 text-right font-medium">Other income</th>
                  <th className="py-2 text-right font-medium">Expenses</th>
                  <th className="px-5 py-2 text-right font-medium">Profit</th>
                </tr>
              </thead>
              <tbody>
                {[...profit.rows, profit.general].map((x) => (
                  <tr key={x.slug} className="border-b border-stone-50">
                    <td className="px-5 py-2.5 font-medium text-stone-900">{x.name}</td>
                    <td className="py-2.5 text-right text-stone-600">{x.slug === "general" ? "–" : x.nights}</td>
                    <td className="py-2.5 text-right text-stone-600">{x.slug === "general" ? "–" : `${x.occupancy}%`}</td>
                    <td className="py-2.5 text-right">{inr(x.revenue)}</td>
                    <td className="py-2.5 text-right">{inr(x.other)}</td>
                    <td className={`py-2.5 text-right ${x.expenses ? "text-amber-700" : "text-stone-400"}`}>{x.expenses ? "− " + inr(x.expenses) : inr(0)}</td>
                    <td className={`px-5 py-2.5 text-right font-medium ${x.profit < 0 ? "text-red-700" : "text-brand-dark"}`}>{inr(x.profit)}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="px-5 py-2.5">Total</td>
                  <td className="py-2.5 text-right">{profit.total.nights}</td>
                  <td className="py-2.5" />
                  <td className="py-2.5 text-right">{inr(profit.total.revenue)}</td>
                  <td className="py-2.5 text-right">{inr(profit.total.other)}</td>
                  <td className="py-2.5 text-right text-amber-700">− {inr(profit.total.expenses)}</td>
                  <td className={`px-5 py-2.5 text-right ${profit.total.profit < 0 ? "text-red-700" : "text-brand-dark"}`}>{inr(profit.total.profit)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-stone-400">Bookings count in the month guests arrive. Expenses not tied to one property are in the General row.</p>
        </Section>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Section title="Where bookings come from" className="min-w-0">
            {sources.length ? (
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full min-w-[440px] text-sm">
                  <thead>
                    <tr className="border-b border-stone-100 text-left text-xs text-stone-400">
                      <th className="px-5 py-2 font-medium">Source</th>
                      <th className="py-2 text-right font-medium">Bookings</th>
                      <th className="py-2 text-right font-medium">Nights</th>
                      <th className="py-2 text-right font-medium">Per night</th>
                      <th className="px-5 py-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sources.map((x) => (
                      <tr key={x.source} className="border-b border-stone-50">
                        <td className="px-5 py-2.5 font-medium text-stone-900">{x.label}</td>
                        <td className="py-2.5 text-right text-stone-600">{x.bookings}</td>
                        <td className="py-2.5 text-right text-stone-600">{x.nights}</td>
                        <td className="py-2.5 text-right text-stone-600">{inr(x.adr)}</td>
                        <td className="px-5 py-2.5 text-right">{inr(x.revenue)} <span className="text-xs text-stone-400">{x.share}%</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No bookings arriving in this period.</Empty>
            )}
          </Section>
          <Section title="Rate per night (ADR and RevPAR)" className="min-w-0">
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[400px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 text-left text-xs text-stone-400">
                    <th className="px-5 py-2 font-medium">Property</th>
                    <th className="py-2 text-right font-medium">Nights sold</th>
                    <th className="py-2 text-right font-medium" title="Average daily rate: revenue per night sold">ADR</th>
                    <th className="px-5 py-2 text-right font-medium" title="Revenue per available night">RevPAR</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((x) => (
                    <tr key={x.slug} className="border-b border-stone-50">
                      <td className="px-5 py-2.5 font-medium text-stone-900">{x.name}</td>
                      <td className="py-2.5 text-right text-stone-600">{x.nights}</td>
                      <td className="py-2.5 text-right">{x.nights ? inr(x.adr) : "–"}</td>
                      <td className="px-5 py-2.5 text-right">{inr(x.revpar)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-stone-400">ADR: what a sold night earned on average. RevPAR: revenue spread over every night in the period, sold or not, so it falls when rooms stand empty.</p>
          </Section>
          <Section title="How far ahead guests book" className="min-w-0">
            {lead.count ? (
              <>
                <p className="mb-4 text-sm text-stone-600">On average <span className="font-semibold text-stone-900">{lead.avg} days</span> before arrival (half book within {lead.median} days).</p>
                <Bars rows={lead.buckets.map((b) => ({ label: b.label, value: b.count, note: lead.count ? `${Math.round((b.count / lead.count) * 100)}%` : "" }))} money={false} color="#b4643c" />
              </>
            ) : (
              <Empty>No bookings arriving in this period.</Empty>
            )}
          </Section>
          <Section title="Cancellations" className="min-w-0">
            {cancel.total ? (
              <div className="space-y-3 text-sm">
                <p className="font-serif text-4xl font-semibold text-stone-900">{cancel.rate}%<span className="ml-2 font-sans text-sm font-normal text-stone-500">{cancel.cancelled} of {cancel.total} bookings due in this period</span></p>
                <dl className="space-y-1">
                  <div className="flex justify-between"><dt className="text-stone-600">Value of cancelled stays</dt><dd className="text-stone-900">{inr(cancel.lost)}</dd></div>
                  <div className="flex justify-between"><dt className="text-stone-600">Of which already paid (kept or to refund)</dt><dd className="text-stone-900">{inr(cancel.kept)}</dd></div>
                </dl>
                {cancel.bySource.length > 0 && <p className="text-xs text-stone-500">By source: {cancel.bySource.map((x) => `${x.label} ${x.count}`).join(" · ")}</p>}
              </div>
            ) : (
              <Empty>No bookings due in this period.</Empty>
            )}
          </Section>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Section title="GST on invoices" className="min-w-0 lg:col-span-2">
            {gst.rows.length ? (
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-stone-100 text-left text-xs text-stone-400">
                      <th className="px-5 py-2 font-medium">Month</th>
                      <th className="py-2 text-right font-medium">Invoices</th>
                      <th className="py-2 text-right font-medium">Taxable value</th>
                      <th className="py-2 text-right font-medium">CGST</th>
                      <th className="py-2 text-right font-medium">SGST</th>
                      <th className="px-5 py-2 text-right font-medium">Invoice total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gst.rows.map((x) => (
                      <tr key={x.month} className="border-b border-stone-50">
                        <td className="px-5 py-2.5 text-stone-900">{monthName(x.month)}</td>
                        <td className="py-2.5 text-right text-stone-600">{x.count}</td>
                        <td className="py-2.5 text-right">{money2(x.taxable)}</td>
                        <td className="py-2.5 text-right">{money2(x.cgst)}</td>
                        <td className="py-2.5 text-right">{money2(x.sgst)}</td>
                        <td className="px-5 py-2.5 text-right">{money2(x.total)}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold">
                      <td className="px-5 py-2.5">Total</td>
                      <td className="py-2.5 text-right">{gstTotal.count}</td>
                      <td className="py-2.5 text-right">{money2(gstTotal.taxable)}</td>
                      <td className="py-2.5 text-right">{money2(gstTotal.tax / 2)}</td>
                      <td className="py-2.5 text-right">{money2(gstTotal.tax / 2)}</td>
                      <td className="px-5 py-2.5 text-right">{money2(gstTotal.total)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No sent or paid invoices in this period.</Empty>
            )}
            <p className="mt-3 text-xs text-stone-400">
              From invoices marked sent or paid, by issue date. {gst.drafts ? `${gst.drafts} draft invoice${gst.drafts === 1 ? " is" : "s are"} left out. ` : ""}
              Check the figures with your accountant before filing.
            </p>
          </Section>

          <Section title="Money received by method" className="min-w-0">
            {methods.length ? (
              <ul className="space-y-2 text-sm">
                {methods.map((m) => (
                  <li key={m.method} className="flex justify-between"><span className="text-stone-600">{m.method}</span><span className="font-medium">{inr(m.amount)}</span></li>
                ))}
                <li className="flex justify-between border-t border-stone-100 pt-2 font-semibold"><span>Total</span><span>{inr(methods.reduce((s, m) => s + m.amount, 0))}</span></li>
              </ul>
            ) : (
              <Empty>No payments recorded in this period.</Empty>
            )}
            <p className="mt-3 text-xs text-stone-400">Payments minus refunds, by the date the money came in. Deposits are left out.</p>
          </Section>
        </div>

        <Section title="Download for your accountant" className="mt-4">
          <p className="mb-3 text-sm text-stone-600">Spreadsheet files (.csv) for {range.label.toLowerCase()}. They open in Excel and Google Sheets.</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(CSV_TYPES).map(([key, label]) => (
              <a key={key} href={`/api/su/csv?type=${key}&period=${range.key}`} className="btn-ghost"><Download className="h-4 w-4" aria-hidden /> {label}</a>
            ))}
          </div>
        </Section>
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Reports" /><DbError error={err} /></>);
  }
}
