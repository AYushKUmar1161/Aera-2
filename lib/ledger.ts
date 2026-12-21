// Payment list maths for a booking. No server code, so the dashboard pages can use it too.
import type { Booking, Payment, PaymentKind } from "./types";

/** The payment list of a booking, with an opening entry for money recorded before payments were itemised. */
export function ledgerOf(b: Booking): Payment[] {
  const list = [...(b.payments ?? [])];
  const net = list.reduce((s, p) => s + (p.kind === "payment" ? p.amount : p.kind === "refund" ? -p.amount : 0), 0);
  if (b.amountPaid > net) {
    const at = b.createdAt || new Date().toISOString();
    list.unshift({ id: "opening", date: at.slice(0, 10), amount: b.amountPaid - net, kind: "payment", method: "", note: "Paid before itemised payments", at });
  }
  return list;
}

export function totalsOf(list: Payment[]) {
  const sum = (k: PaymentKind) => list.filter((p) => p.kind === k).reduce((s, p) => s + p.amount, 0);
  return { amountPaid: sum("payment") - sum("refund"), depositHeld: sum("deposit") - sum("deposit_return"), refunded: sum("refund") };
}
