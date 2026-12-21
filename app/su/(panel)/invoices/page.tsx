import Link from "next/link";
import { Plus } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { listInvoices } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { Badge, DbError, Empty, PageHeader, Section, StatCard } from "@/components/su/ui";
import { CheckCircle2, Clock, FileText } from "lucide-react";

export const dynamic = "force-dynamic";

const INVOICE_TONE = { draft: "gray", sent: "amber", paid: "green" } as const;

export default async function InvoicesPage() {
  await requireSu("money");
  try {
    const invoices = await listInvoices();
    const unpaid = invoices.filter((i) => i.status !== "paid");
    return (
      <>
        <PageHeader title="Invoices" subtitle="Bills for guests and clients. Open one to print or save it as a PDF.">
          <Link href="/su/invoices/new" className="btn-primary"><Plus className="h-4 w-4" aria-hidden /> New invoice</Link>
        </PageHeader>
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard icon={FileText} label="Invoices" value={String(invoices.length)} tone="gray" />
          <StatCard icon={Clock} label="Unpaid" value={inr(unpaid.reduce((s, i) => s + i.total, 0))} hint={`${unpaid.length} invoice${unpaid.length === 1 ? "" : "s"}`} tone="amber" />
          <StatCard icon={CheckCircle2} label="Paid" value={inr(invoices.filter((i) => i.status === "paid").reduce((s, i) => s + i.total, 0))} />
        </div>
        <Section title="All invoices">
          {invoices.length ? (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 text-left text-xs text-stone-400">
                    <th className="px-5 py-2 font-medium">Number</th>
                    <th className="py-2 font-medium">Bill to</th>
                    <th className="py-2 font-medium">Issued</th>
                    <th className="py-2 font-medium">Due</th>
                    <th className="py-2 text-right font-medium">Total</th>
                    <th className="px-5 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((i) => (
                    <tr key={i.id} className="border-b border-stone-50 last:border-0 hover:bg-stone-50/60">
                      <td className="px-5 py-2.5"><Link href={`/su/invoices/${i.id}`} className="font-medium text-brand hover:underline">{i.number}</Link></td>
                      <td className="py-2.5 text-stone-900">{i.billTo.name}</td>
                      <td className="py-2.5 text-stone-600">{fmtDate(i.issueDate)}</td>
                      <td className="py-2.5 text-stone-600">{fmtDate(i.dueDate)}</td>
                      <td className="py-2.5 text-right font-medium">{inr(i.total)}</td>
                      <td className="px-5 py-2.5"><Badge tone={INVOICE_TONE[i.status]}>{i.status[0].toUpperCase() + i.status.slice(1)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No invoices yet. Create one from a booking or from scratch.</Empty>
          )}
        </Section>
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Invoices" /><DbError error={err} /></>);
  }
}
