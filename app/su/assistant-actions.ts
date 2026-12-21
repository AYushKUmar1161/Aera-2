"use server";

import { revalidatePath } from "next/cache";
import { assertSu } from "@/lib/auth";
import { addDays, today } from "@/lib/dates";
import { assistantReady, clearConversation, currentView, decide, sendMessage, type ChatView, type Pending } from "@/lib/assistant";
import { addPaymentAction, createBlockAction, createExpenseAction, saveBookingAction } from "./actions";

type Result = { ok: true; view: ChatView } | { ok: false; error: string };

async function guard<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    await assertSu("owner");
    if (!assistantReady()) return { ok: false, error: "Bro isn't set up yet." };
    return { ok: true, value: await fn() };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Something went wrong." };
  }
}

const wrap = async (fn: () => Promise<ChatView>): Promise<Result> => {
  const r = await guard(fn);
  return r.ok ? { ok: true, view: r.value } : r;
};

export async function assistantViewAction(): Promise<Result> {
  return wrap(currentView);
}

export async function assistantSendAction(text: string): Promise<Result> {
  return wrap(() => sendMessage(String(text ?? "")));
}

export async function assistantNewChatAction(): Promise<Result> {
  return wrap(async () => {
    await clearConversation();
    return { lines: [], pending: [] };
  });
}

/** Runs a confirmed change through the same server action the dashboard's own buttons use. */
async function execute(p: Pending): Promise<string> {
  const i = p.input;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  let r;
  switch (p.name) {
    case "create_booking":
      r = await saveBookingAction(null, {
        propertySlug: s(i.property),
        guestName: s(i.guest_name),
        phone: s(i.phone),
        email: s(i.email),
        guests: typeof i.guests === "number" ? i.guests : 2,
        checkIn: s(i.check_in),
        checkOut: s(i.check_out),
        amount: typeof i.amount === "number" ? i.amount : undefined,
        source: s(i.source) || "direct",
        status: "confirmed",
        notes: s(i.notes),
      });
      break;
    case "block_dates":
      // Bro's tool gives the first free day again; the dashboard's action wants the last blocked night.
      r = await createBlockAction({ propertySlug: s(i.property), start: s(i.start), end: addDays(s(i.end), -1), reason: s(i.reason) });
      break;
    case "record_payment":
      r = await addPaymentAction(s(i.booking_id), { amount: Number(i.amount), kind: "payment", method: s(i.method) || "UPI", date: today(), note: s(i.note) || "Recorded by Bro" });
      break;
    case "add_expense":
      r = await createExpenseAction({ date: s(i.date), amount: Number(i.amount), category: s(i.category), propertySlug: s(i.property) || "general", merchant: s(i.merchant), notes: s(i.notes) });
      break;
  }
  if (!r?.ok) throw new Error(r && !r.ok ? r.error : "Failed.");
  return `Done. ${p.summary}`;
}

export async function assistantDecideAction(id: string, approve: boolean): Promise<Result> {
  const r = await wrap(() => decide(String(id), Boolean(approve), execute));
  revalidatePath("/su", "layout");
  return r;
}
