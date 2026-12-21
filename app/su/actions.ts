"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertSu, changePassword, checkPassword, checkStaffLogin, currentUser, endSession, homeFor, passwordConfigured, startSession, startStaffSession, type Area } from "@/lib/auth";
import { writeBackup } from "@/lib/backup";
import * as data from "@/lib/data";
import { fetchIcal } from "@/lib/ical";
import { isLocalUrl, siteUrl } from "@/lib/feeds";
import { createPaymentLink, fetchPaymentLink, razorpayConfigured, razorpayTestMode } from "@/lib/razorpay";
import type { BookingStatus, BusinessSettings, CheckinInfo, HousekeepingStatus, InvoiceStatus, Receipt, ReviewStatus } from "@/lib/types";

export type ActionResult = { ok: true; id?: string; message?: string; undo?: string } | { ok: false; error: string };

async function run(fn: () => Promise<string | void | { id?: string; message?: string; undo?: string }>, area: Area = "front"): Promise<ActionResult> {
  try {
    await assertSu(area);
    const out = await fn();
    revalidatePath("/su", "layout");
    if (typeof out === "string") return { ok: true, id: out };
    return { ok: true, ...(out ?? {}) };
  } catch (err) {
    if (err instanceof data.UserError) return { ok: false, error: err.message };
    if (err instanceof Error && (err.message.startsWith("Not signed in") || err.message.startsWith("Not allowed"))) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "Something went wrong. Check that the database is running and try again." };
  }
}

/* login */

const failures = new Map<string, { count: number; until: number }>();

export async function loginAction(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const key = username || "owner"; // slow down repeated wrong guesses, per account
  const f = failures.get(key);
  if (f && f.until > Date.now()) return { error: "Too many wrong tries. Wait a minute and try again." };
  const fail = async (message: string) => {
    const count = (f?.count ?? 0) + 1;
    failures.set(key, { count, until: count >= 5 ? Date.now() + 60_000 : 0 });
    await new Promise((r) => setTimeout(r, 400));
    return { error: message };
  };
  let home = "/su";
  if (username) {
    let member;
    try {
      member = await checkStaffLogin(username, password);
    } catch {
      return { error: "The database could not be reached. Is it running?" };
    }
    if (!member) return fail("Wrong username or password.");
    failures.delete(key);
    await startStaffSession(member);
    home = homeFor(member.role);
    try {
      await data.touchStaffLogin(member.id);
      await data.logActivity("login", "Signed in", `${member.name} (${member.role})`, member.name);
    } catch {
      // signing in should still work
    }
  } else {
    if (!(await passwordConfigured())) return { error: "No password is set. Add SU_PASSWORD to .env.local and restart." };
    if (!(await checkPassword(password))) return fail("Wrong password.");
    failures.delete(key);
    await startSession();
    try {
      await data.logActivity("login", "Signed in", "Dashboard login", "Owner");
    } catch {
      // The database may be off; signing in should still work.
    }
  }
  redirect(home);
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/su/login");
}

/* bookings & blocks */

export async function saveBookingAction(id: string | null, input: data.BookingInput) {
  return run(() => (id ? data.updateBooking(id, input) : data.createBooking(input)));
}

export async function setBookingStatusAction(id: string, status: BookingStatus) {
  return run(() => data.setBookingStatus(id, status));
}

export async function recordPaymentAction(id: string, amount: number, method = "UPI") {
  return run(() => data.recordPayment(id, amount, method));
}

export async function addPaymentAction(id: string, input: { amount: number; kind: string; method: string; date: string; note: string }) {
  return run(() => data.addPayment(id, input));
}

export async function removePaymentAction(bookingId: string, paymentId: string) {
  return run(() => data.removePayment(bookingId, paymentId));
}

export async function saveCheckinAction(id: string, input: Partial<CheckinInfo> & { guests?: number; markCheckedIn?: boolean }) {
  return run(() => data.saveCheckin(id, input));
}

/** Warn about blacklisted guests while a booking is being typed in. */
export async function checkGuestAction(phone: string, email: string, name: string): Promise<{ blacklisted: boolean; reason: string; notes: string } | null> {
  try {
    await assertSu();
    if (!phone && !email) return null;
    const g = await data.findGuest(phone, email, name);
    return g ? { blacklisted: g.blacklisted, reason: g.reason, notes: g.notes } : null;
  } catch {
    return null;
  }
}

export async function deleteBookingAction(id: string) {
  return run(async () => {
    const undo = await data.deleteBooking(id);
    return undo ? { undo, message: "Booking moved to trash" } : undefined;
  });
}

export async function createBlockAction(input: { propertySlug: string; start: string; end: string; reason?: string }) {
  return run(() => data.createBlock(input));
}

export async function deleteBlockAction(id: string) {
  return run(async () => {
    const undo = await data.deleteBlock(id);
    return undo ? { undo, message: "Block moved to trash" } : undefined;
  });
}

/* website requests */

export async function acceptRequestAction(id: string, amount?: number) {
  return run(() => data.acceptRequest(id, amount));
}

export async function declineRequestAction(id: string) {
  return run(() => data.declineRequest(id));
}

/* money */

export async function createExpenseAction(input: Record<string, unknown>, receipt?: Receipt | null) {
  return run(() => data.createExpense(input, receipt), "money");
}

export async function deleteExpenseAction(id: string) {
  return run(async () => {
    const undo = await data.deleteExpense(id);
    return undo ? { undo, message: "Expense moved to trash" } : undefined;
  }, "money");
}

export async function createIncomeAction(input: Record<string, unknown>) {
  return run(() => data.createIncome(input), "money");
}

export async function deleteIncomeAction(id: string) {
  return run(async () => {
    const undo = await data.deleteIncome(id);
    return undo ? { undo, message: "Income entry moved to trash" } : undefined;
  }, "money");
}

export async function createInvoiceAction(input: Parameters<typeof data.createInvoice>[0]) {
  return run(() => data.createInvoice(input), "money");
}

export async function setInvoiceStatusAction(id: string, status: InvoiceStatus) {
  return run(() => data.setInvoiceStatus(id, status), "money");
}

export async function deleteInvoiceAction(id: string) {
  return run(async () => {
    const undo = await data.deleteInvoice(id);
    return undo ? { undo, message: "Invoice moved to trash" } : undefined;
  }, "money");
}

/* reviews */

export async function setReviewStatusAction(id: string, status: ReviewStatus) {
  return run(() => data.setReviewStatus(id, status));
}

export async function deleteReviewAction(id: string) {
  return run(async () => {
    const undo = await data.deleteReview(id);
    return undo ? { undo, message: "Review moved to trash" } : undefined;
  });
}

/* settings */

export async function saveBusinessAction(input: Partial<BusinessSettings>) {
  return run(() => data.saveBusiness(input), "owner");
}

export async function savePropertyAction(slug: string, input: { pricePerNight: number; active: boolean; icalUrl: string; bookingIcalUrl?: string }) {
  return run(async () => {
    const icalUrl = (input.icalUrl || "").trim();
    const bookingIcalUrl = (input.bookingIcalUrl || "").trim();
    for (const u of [icalUrl, bookingIcalUrl]) if (u && !/^https:\/\//i.test(u)) throw new data.UserError("Calendar links must start with https://");
    const price = Math.round(Number(input.pricePerNight) || 0);
    if (price < 0 || price > 10_00_000) throw new data.UserError("Enter a sensible nightly price.");
    await data.savePropertySettings(slug, { pricePerNight: price, active: Boolean(input.active), icalUrl, bookingIcalUrl });
    await data.logActivity("settings", "Property settings saved", `${data.propertyName(slug)} · ₹${price.toLocaleString("en-IN")}/night${input.active ? "" : " · hidden"}`);
  }, "owner");
}

export async function syncCalendarAction(slug: string) {
  return run(async () => {
    const property = await data.getProperty(slug);
    if (!property) throw new data.UserError("Unknown property.");
    const feeds = ([["airbnb", property.icalUrl], ["booking", property.bookingIcalUrl]] as const).filter(([, url]) => url);
    if (!feeds.length) throw new data.UserError("Add an Airbnb or Booking.com calendar link first and save.");
    const parts: string[] = [];
    let failed = false;
    for (const [source, url] of feeds) {
      const name = source === "airbnb" ? "Airbnb" : "Booking.com";
      try {
        const events = await fetchIcal(url);
        const count = await data.replaceImportedBlocks(slug, source, events);
        parts.push(`${name}: ${count} booked range${count === 1 ? "" : "s"}`);
      } catch (err) {
        failed = true;
        parts.push(`${name} failed: ${err instanceof Error ? err.message : "unknown error"}`);
      }
    }
    const result = parts.join(" · ");
    await data.savePropertySettings(slug, { lastSyncAt: new Date().toISOString(), lastSyncResult: result });
    await data.logActivity("sync", "Calendar sync", `${property.name} · ${result}`);
    if (failed) throw new data.UserError(result);
    return { message: result };
  }, "owner");
}

export async function savePriceRulesAction(slug: string, input: { weekendPrice: number; seasons: unknown[]; longStay: unknown[] }) {
  return run(() => data.savePriceRules(slug, input), "owner");
}

export async function saveTemplatesAction(input: Record<string, string>) {
  return run(() => data.saveTemplates(input), "owner");
}

/* guests */

export async function saveGuestAction(input: { key: string; name: string; phone: string; notes: string; blacklisted: boolean; reason: string }) {
  return run(() => data.saveGuestProfile(input));
}

/* operations */

export async function setHousekeepingAction(slug: string, date: string, status: HousekeepingStatus, note?: string) {
  return run(() => data.setHousekeeping(slug, date, status, note), "ops");
}

export async function createMaintenanceAction(input: Record<string, unknown>) {
  return run(() => data.createMaintenance(input), "ops");
}

export async function setMaintenanceStatusAction(id: string, status: "open" | "fixed", cost?: number, method?: string) {
  return run(() => data.setMaintenanceStatus(id, status, cost, method), "ops");
}

export async function deleteMaintenanceAction(id: string) {
  return run(async () => {
    const undo = await data.deleteMaintenance(id);
    return undo ? { undo, message: "Repair job moved to trash" } : undefined;
  }, "ops");
}

/* trash, backups, password */

export async function restoreTrashAction(trashId: string) {
  return run(async () => {
    const user = await currentUser();
    await data.restoreFromTrash(trashId, user?.role ?? "housekeeping");
    return { message: "Restored" };
  }, "ops");
}

export async function deleteForeverAction(trashId: string) {
  return run(() => data.deleteForever(trashId), "owner");
}

export async function backupNowAction() {
  return run(async () => ({ message: `Saved ${await writeBackup("manual")}` }), "owner");
}

export async function changePasswordAction(input: { current: string; next: string; confirm: string }) {
  return run(async () => {
    const problem = await changePassword(String(input.current ?? ""), String(input.next ?? ""), String(input.confirm ?? ""));
    if (problem) throw new data.UserError(problem);
    await startSession(); // keep this browser signed in; all others are signed out
    await data.logActivity("settings", "Password changed", "Other devices were signed out");
    return { message: "Password changed. Other devices have been signed out." };
  }, "owner");
}

/* staff accounts (owner only) */

export async function createStaffAction(input: { name: string; username: string; role: string; password: string }) {
  return run(async () => ({ id: await data.createStaff(input), message: "Staff account added" }), "owner");
}

export async function updateStaffAction(id: string, input: { name?: string; role?: string; active?: boolean; password?: string }) {
  return run(async () => {
    await data.updateStaff(id, input);
    return { message: input.password ? "Password changed. They need to sign in again." : "Saved" };
  }, "owner");
}

export async function deleteStaffAction(id: string) {
  return run(() => data.deleteStaff(id), "owner");
}

/* guest register */

export async function setFormCAction(id: string, ref: string) {
  return run(() => data.setFormC(id, ref));
}

/* reminders */

export async function createTaskAction(input: { title: string; due: string; propertySlug: string; forRole: string; notes: string }) {
  return run(() => data.createTask(input), "ops");
}

export async function setTaskDoneAction(id: string, done: boolean) {
  return run(() => data.setTaskDone(id, done), "ops");
}

export async function deleteTaskAction(id: string) {
  return run(async () => {
    const undo = await data.deleteTask(id);
    return undo ? { undo, message: "Reminder moved to trash" } : undefined;
  }, "ops");
}

/* supplies */

export async function createSupplyAction(input: { propertySlug: string; name: string; unit: string; quantity: number; minQuantity: number }) {
  return run(() => data.createSupply(input), "ops");
}

export async function addStandardSuppliesAction(propertySlug: string) {
  return run(async () => {
    const n = await data.addStandardSupplies(propertySlug);
    return { message: n ? `${n} items added` : "All standard items are already on the list" };
  }, "ops");
}

export async function updateSupplyAction(id: string, input: { delta?: number; quantity?: number; minQuantity?: number; name?: string; unit?: string }) {
  return run(() => data.updateSupply(id, input), "ops");
}

export async function deleteSupplyAction(id: string) {
  return run(async () => {
    const undo = await data.deleteSupply(id);
    return undo ? { undo, message: "Item moved to trash" } : undefined;
  }, "ops");
}

/* calendar drag and drop */

export async function moveBookingAction(id: string, input: { propertySlug: string; checkIn: string; checkOut: string }) {
  return run(async () => {
    await data.moveBooking(id, input);
    return { message: "Booking moved" };
  });
}

/* guest check-in link */

export async function checkinLinkAction(id: string) {
  return run(async () => {
    const token = await data.checkinToken(id);
    const url = `${siteUrl()}/checkin/${token}`;
    return { id: url, message: isLocalUrl(url) ? "local" : "" };
  });
}

/* Razorpay payment links (off until keys are set) */

export async function createPaymentLinkAction(bookingId: string, amount: number) {
  return run(async () => {
    if (!razorpayConfigured()) throw new data.UserError("Payment links are not set up yet: add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env.local and restart.");
    const b = await data.getBooking(bookingId);
    if (!b) throw new data.UserError("Booking not found.");
    const rupees = Math.round(Number(amount) || 0);
    const due = Math.max(0, b.amount - b.amountPaid);
    if (rupees < 1) throw new data.UserError("Enter an amount above zero.");
    if (rupees > due) throw new data.UserError(`Only ₹${due.toLocaleString("en-IN")} is still due.`);
    let link;
    try {
      link = await createPaymentLink({ amount: rupees, bookingId, description: `${data.propertyName(b.propertySlug)} · ${b.checkIn} to ${b.checkOut}`, name: b.guestName, phone: b.phone, email: b.email });
    } catch (err) {
      throw new data.UserError(err instanceof Error ? err.message : "Razorpay could not be reached.");
    }
    await data.addPaymentLink(bookingId, { id: link.id, url: link.short_url, amount: rupees, status: link.status, createdAt: new Date().toISOString() });
    return { id: link.short_url, message: razorpayTestMode() ? "Test-mode link made (no real money)." : "Payment link made." };
  });
}

export async function checkPaymentLinkAction(bookingId: string, linkId: string) {
  return run(async () => {
    let link;
    try {
      link = await fetchPaymentLink(linkId);
    } catch (err) {
      throw new data.UserError(err instanceof Error ? err.message : "Razorpay could not be reached.");
    }
    const r = await data.syncPaymentLink(bookingId, linkId, link.status, link.amount_paid);
    return { message: r === "paid" ? "Paid: the payment was added to the booking." : `Status: ${link.status}` };
  });
}

/* automatic messages (off until email / WhatsApp keys are set) */

export async function saveAutomationAction(input: { enabled: boolean; kinds: Record<string, boolean> }) {
  return run(async () => {
    const { saveAutomation } = await import("@/lib/automation");
    await saveAutomation(input);
    return { message: input.enabled ? "Automatic messages are on" : "Automatic messages are off" };
  }, "owner");
}

export async function runMessagesNowAction() {
  return run(async () => {
    const { runAutomaticMessages, getAutomation } = await import("@/lib/automation");
    if (!(await getAutomation()).enabled) throw new data.UserError("Turn automatic messages on first.");
    const r = await runAutomaticMessages({ force: true });
    return { message: r.sent || r.failed ? `${r.sent} sent${r.failed ? `, ${r.failed} failed` : ""}` : "Nothing due right now" };
  }, "owner");
}
