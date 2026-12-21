import { Paperclip } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getProperties, listExpenses, propertyName } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { ExpenseForm } from "@/components/su/ExpenseForm";
import { DbError, Empty, PageHeader, Section } from "@/components/su/ui";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  await requireSu("money");
  try {
    const [properties, expenses] = await Promise.all([getProperties(), listExpenses()]);
    const withReceipts = expenses.filter((e) => e.hasReceipt).slice(0, 12);
    return (
      <>
        <PageHeader title="Upload" subtitle="Snap or drop a bill, fill in the amount, and it is saved as an expense with the receipt attached." />
        <div className="grid gap-4 xl:grid-cols-5">
          <Section title="New receipt" className="xl:col-span-3">
            <ExpenseForm properties={properties.map((p) => ({ slug: p.slug, name: p.name }))} receiptFirst />
          </Section>
          <Section title="Recent receipts" className="xl:col-span-2">
            {withReceipts.length ? (
              <ul className="divide-y divide-stone-50">
                {withReceipts.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-stone-900">{e.merchant || e.category}</p>
                      <p className="truncate text-xs text-stone-400">{fmtDate(e.date)} · {e.category} · {propertyName(e.propertySlug)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{inr(e.amount)}</span>
                      <a href={`/api/su/receipt/${e.id}`} target="_blank" rel="noopener" className="rounded-lg p-1 text-brand hover:bg-brand-soft" title="View receipt"><Paperclip className="h-4 w-4" aria-label="View receipt" /></a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Receipts you upload will be listed here.</Empty>
            )}
          </Section>
        </div>
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Upload" /><DbError error={err} /></>);
  }
}
