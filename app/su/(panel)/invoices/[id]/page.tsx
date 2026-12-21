import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getBusiness, getInvoice } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { setInvoiceStatusAction } from "@/app/su/actions";
import { ActionButton } from "@/components/su/client";
import { Badge } from "@/components/su/ui";
import { DeleteInvoice, PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

const money2 = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireSu("money");
  const { id } = await params;
  const [inv, business] = await Promise.all([getInvoice(id.slice(0, 60)), getBusiness()]);
  if (!inv) notFound();
  const tone = { draft: "gray", sent: "amber", paid: "green" } as const;
  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link href="/su/invoices" className="inline-flex items-center gap-1 text-sm text-stone-600 hover:text-stone-900"><ArrowLeft className="h-4 w-4" aria-hidden /> Invoices</Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone[inv.status]}>{inv.status[0].toUpperCase() + inv.status.slice(1)}</Badge>
          {inv.status === "draft" && <ActionButton label="Mark sent" action={setInvoiceStatusAction.bind(null, inv.id, "sent")} />}
          {inv.status !== "paid" && <ActionButton className="btn-primary" label="Mark paid" action={setInvoiceStatusAction.bind(null, inv.id, "paid")} />}
          {inv.status === "paid" && <ActionButton label="Mark unpaid" action={setInvoiceStatusAction.bind(null, inv.id, "sent")} />}
          <PrintButton />
          <DeleteInvoice id={inv.id} number={inv.number} />
        </div>
      </div>

      <article className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm ring-1 ring-stone-100 print:max-w-none print:p-0 print:shadow-none print:ring-0">
        <header className="flex flex-wrap justify-between gap-6 border-b border-stone-100 pb-6">
          <div>
            <p className="font-serif text-3xl font-semibold text-brand-dark">{business.name}</p>
            {business.legalName && <p className="text-sm text-stone-700">{business.legalName}</p>}
            <p className="whitespace-pre-line text-sm text-stone-500">{business.address}</p>
            <p className="text-sm text-stone-500">{[business.phone, business.email].filter(Boolean).join(" · ")}</p>
            {business.gstin && <p className="text-sm text-stone-500">GSTIN: {business.gstin}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-widest text-stone-400">{inv.gstPercent > 0 ? "Tax invoice" : "Invoice"}</p>
            <p className="font-serif text-2xl font-semibold text-stone-900">{inv.number}</p>
            <p className="mt-2 text-sm text-stone-500">Issued {fmtDate(inv.issueDate)}</p>
            <p className="text-sm text-stone-500">Due {fmtDate(inv.dueDate)}</p>
          </div>
        </header>
        <section className="py-6">
          <p className="text-xs uppercase tracking-widest text-stone-400">Bill to</p>
          <p className="mt-1 font-medium text-stone-900">{inv.billTo.name}</p>
          {inv.billTo.address && <p className="text-sm text-stone-600">{inv.billTo.address}</p>}
          <p className="text-sm text-stone-600">{[inv.billTo.phone, inv.billTo.email].filter(Boolean).join(" · ")}</p>
        </section>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-400">
              <th className="py-2 font-medium">Description</th>
              <th className="py-2 text-right font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Rate</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((it, i) => (
              <tr key={i} className="border-b border-stone-50">
                <td className="py-3 pr-4 text-stone-900">{it.description}</td>
                <td className="py-3 text-right text-stone-600">{it.qty}</td>
                <td className="py-3 text-right text-stone-600">{money2(it.rate)}</td>
                <td className="py-3 text-right">{money2(it.qty * it.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-stone-500">Subtotal</dt><dd>{money2(inv.subtotal)}</dd></div>
          {inv.gstPercent > 0 && (
            <>
              <div className="flex justify-between"><dt className="text-stone-500">CGST {inv.gstPercent / 2}%</dt><dd>{money2(inv.tax / 2)}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">SGST {inv.gstPercent / 2}%</dt><dd>{money2(inv.tax / 2)}</dd></div>
            </>
          )}
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-semibold"><dt>Total</dt><dd>{money2(inv.total)}</dd></div>
        </dl>
        {inv.notes && <p className="mt-8 whitespace-pre-line text-sm text-stone-600">{inv.notes}</p>}
        <p className="mt-10 text-center text-xs text-stone-400">Thank you for staying with {business.name}.</p>
      </article>
    </>
  );
}
