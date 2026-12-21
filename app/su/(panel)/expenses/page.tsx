import { Paperclip, Trash2 } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getProperties, listExpenses, propertyName } from "@/lib/data";
import { addDays, fmtDate, PERIODS, periodRange } from "@/lib/dates";
import { inr } from "@/lib/format";
import { groupSum } from "@/lib/stats";
import { EXPENSE_CATEGORIES } from "@/lib/types";
import { deleteExpenseAction } from "@/app/su/actions";
import { Bars } from "@/components/su/charts";
import { ActionButton, FilterSelect } from "@/components/su/client";
import { DbError, Empty, PageHeader, Section } from "@/components/su/ui";
import { AddExpenseButton } from "./AddExpense";

export const dynamic = "force-dynamic";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ period?: string; property?: string; category?: string }> }) {
  await requireSu("money");
  const sp = await searchParams;
  const range = periodRange(sp.period ?? "this-month");
  try {
    const properties = await getProperties();
    const property = sp.property === "general" || properties.some((p) => p.slug === sp.property) ? sp.property! : "all";
    const category = (EXPENSE_CATEGORIES as readonly string[]).includes(sp.category ?? "") ? sp.category! : "all";
    let list = await listExpenses({ from: range.from, to: range.to, property });
    const byCategory = groupSum(list, (e) => e.category, (e) => e.amount);
    const byProperty = groupSum(list, (e) => propertyName(e.propertySlug), (e) => e.amount);
    if (category !== "all") list = list.filter((e) => e.category === category);
    const total = list.reduce((s, e) => s + e.amount, 0);
    const props = properties.map((p) => ({ slug: p.slug, name: p.name }));

    return (
      <>
        <PageHeader title="Expenses" subtitle={`${range.label} · ${fmtDate(range.from)} to ${fmtDate(addDays(range.to, -1))}`}>
          <FilterSelect name="property" label="Property" value={property} options={[{ value: "all", label: "All properties" }, { value: "general", label: "General" }, ...props.map((p) => ({ value: p.slug, label: p.name }))]} />
          <FilterSelect name="category" label="Category" value={category} options={[{ value: "all", label: "All categories" }, ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))]} />
          <FilterSelect name="period" label="Period" value={range.key} options={PERIODS.map((p) => ({ value: p.key, label: p.label }))} />
          <AddExpenseButton properties={props} />
        </PageHeader>

        <div className="grid gap-4 lg:grid-cols-3">
          <Section title="Spent">
            <p className="font-serif text-4xl font-semibold text-stone-900">{inr(total)}</p>
            <p className="mt-1 text-sm text-stone-500">{list.length} expense{list.length === 1 ? "" : "s"}{category !== "all" ? ` in ${category}` : ""}</p>
          </Section>
          <Section title="By category">{byCategory.length ? <Bars color="#c0784f" rows={byCategory.slice(0, 6).map((r) => ({ label: r.key, value: r.value }))} /> : <Empty>Nothing spent.</Empty>}</Section>
          <Section title="By property">{byProperty.length ? <Bars color="#9ba896" rows={byProperty.map((r) => ({ label: r.key, value: r.value }))} /> : <Empty>Nothing spent.</Empty>}</Section>
        </div>

        <Section title="All expenses" className="mt-4">
          {list.length ? (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 text-left text-xs text-stone-400">
                    <th className="px-5 py-2 font-medium">Date</th>
                    <th className="py-2 font-medium">Category</th>
                    <th className="py-2 font-medium">Paid to</th>
                    <th className="py-2 font-medium">Property</th>
                    <th className="py-2 font-medium">Method</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                    <th className="px-5 py-2"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((e) => (
                    <tr key={e.id} className="border-b border-stone-50 last:border-0">
                      <td className="px-5 py-2.5 text-stone-600">{fmtDate(e.date)}</td>
                      <td className="py-2.5 text-stone-900">{e.category}{e.notes && <span className="block max-w-[220px] truncate text-xs text-stone-400">{e.notes}</span>}</td>
                      <td className="py-2.5 text-stone-600">{e.merchant || "—"}</td>
                      <td className="py-2.5 text-stone-600">{propertyName(e.propertySlug)}</td>
                      <td className="py-2.5 text-stone-600">{e.paymentMethod}{e.paidBy ? ` · ${e.paidBy}` : ""}</td>
                      <td className="py-2.5 text-right font-medium">{inr(e.amount)}</td>
                      <td className="px-5 py-2.5">
                        <div className="flex justify-end gap-1">
                          {e.hasReceipt && (
                            <a href={`/api/su/receipt/${e.id}`} target="_blank" rel="noopener" className="rounded-lg p-1 text-brand hover:bg-brand-soft" title="View receipt"><Paperclip className="h-4 w-4" aria-label="View receipt" /></a>
                          )}
                          <ActionButton className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Delete" label={<Trash2 className="h-4 w-4" aria-label="Delete expense" />}
                            confirm={`Move this ${inr(e.amount)} expense to the trash?`} action={deleteExpenseAction.bind(null, e.id)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No expenses in this period.</Empty>
          )}
        </Section>
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Expenses" /><DbError error={err} /></>);
  }
}
