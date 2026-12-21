"use client";

import { useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import { deleteInvoiceAction } from "@/app/su/actions";
import { ActionButton } from "@/components/su/client";

export function PrintButton() {
  return <button className="btn-ghost" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden /> Print / PDF</button>;
}

export function DeleteInvoice({ id, number }: { id: string; number: string }) {
  const router = useRouter();
  return (
    <ActionButton className="btn-danger" label="Delete" confirm={`Move invoice ${number} to the trash? You can restore it for 30 days.`}
      action={async () => { const r = await deleteInvoiceAction(id); if (r.ok) router.push("/su/invoices"); return r; }} />
  );
}
