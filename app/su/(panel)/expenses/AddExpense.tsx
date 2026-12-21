"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Modal } from "@/components/su/client";
import { ExpenseForm } from "@/components/su/ExpenseForm";

export function AddExpenseButton({ properties }: { properties: { slug: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden /> Add expense</button>
      {open && (
        <Modal title="Add expense" onClose={() => setOpen(false)} wide>
          <ExpenseForm properties={properties} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}
