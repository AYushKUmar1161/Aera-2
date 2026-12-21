import { randomBytes } from "crypto";
import type { DocumentData, Query, QuerySnapshot, Transaction } from "firebase-admin/firestore";
import { db, COL } from "./db";
import { can, currentUser, forgetStaff, hashStaffPassword } from "./auth";
import type { Area } from "./access";
import { addDays, isDate, nightsBetween, overlaps, stayNights, today } from "./dates";
import { clean, toNumber } from "./format";
import { LOCATION_LISTINGS, PROPERTY_DATA } from "@/content/siteContent";
import { quoteStay } from "./pricing";
import { guestKey } from "./guests";
import { cleanCheckin, isForeign } from "./checkin";
import { ledgerOf, totalsOf } from "./ledger";
import {
  PAYMENT_METHODS,
  BOOKING_STATUSES,
  HOUSEKEEPING_STATUSES,
  PAYMENT_KINDS,
  SOURCES,
  TEMPLATE_LABELS,
  type Activity,
  type ActivityType,
  type Block,
  type Booking,
  type BookingRequest,
  type BookingSource,
  type BookingStatus,
  type BusinessSettings,
  type CheckinInfo,
  type Expense,
  type GuestProfile,
  type HousekeepingEntry,
  type HousekeepingStatus,
  type LongStayDiscount,
  type MaintenanceTask,
  type MessageTemplates,
  type Payment,
  type PaymentLink,
  type PaymentKind,
  type Season,
  type TemplateKey,
  type TrashItem,
  type Income,
  type Invoice,
  type InvoiceItem,
  type InvoiceStatus,
  type PropertyInfo,
  type PropertySettings,
  type Receipt,
  type Review,
  type ReviewStatus,
  type Role,
  type StaffMember,
  type StaffRole,
  type Supply,
  type Task,
} from "./types";

const now = () => new Date().toISOString();

function rows<T>(snap: QuerySnapshot<DocumentData>): T[] {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
}

export class UserError extends Error {}

/* ------------------------------------------------------------------ activity */

export async function logActivity(type: ActivityType, action: string, detail: string, by?: string): Promise<void> {
  let who = by;
  if (who === undefined) {
    try {
      who = (await currentUser())?.name; // undefined for the public website
    } catch {
      who = undefined;
    }
  }
  await db().collection(COL.activity).add({ type, action, detail, at: now(), ...(who ? { by: who } : {}) });
}

export async function listActivity(limit = 200, type?: string): Promise<Activity[]> {
  // Filter by type in memory so no extra database index is needed.
  const q = db().collection(COL.activity).orderBy("at", "desc").limit(type ? 2000 : limit);
  const list = rows<Activity>(await q.get());
  return type ? list.filter((a) => a.type === type).slice(0, limit) : list;
}

/* ------------------------------------------------------------------ settings */

const DEFAULT_BUSINESS: BusinessSettings = {
  name: "AeraLiving",
  legalName: "",
  gstin: "",
  address: "Dehradun, Uttarakhand",
  phone: "",
  email: "",
  invoicePrefix: "AERA-",
  nextInvoiceNumber: 1,
  defaultGst: 0,
};

export async function getBusiness(): Promise<BusinessSettings> {
  const snap = await db().collection(COL.settings).doc("business").get();
  return { ...DEFAULT_BUSINESS, ...(snap.data() as Partial<BusinessSettings> | undefined) };
}

export async function saveBusiness(input: Partial<BusinessSettings>): Promise<void> {
  const patch: Partial<BusinessSettings> = {
    name: clean(input.name, 80) || DEFAULT_BUSINESS.name,
    legalName: clean(input.legalName, 120),
    gstin: clean(input.gstin, 20).toUpperCase(),
    address: clean(input.address, 300),
    phone: clean(input.phone, 30),
    email: clean(input.email, 120),
    invoicePrefix: clean(input.invoicePrefix, 12) || DEFAULT_BUSINESS.invoicePrefix,
    defaultGst: Math.min(28, Math.max(0, toNumber(input.defaultGst))),
  };
  if (input.nextInvoiceNumber !== undefined) {
    patch.nextInvoiceNumber = Math.max(1, Math.floor(toNumber(input.nextInvoiceNumber)));
  }
  await db().collection(COL.settings).doc("business").set(patch, { merge: true });
  await logActivity("settings", "Business details updated", patch.name ?? "");
}

export async function getPropertySettings(): Promise<Record<string, PropertySettings>> {
  const snap = await db().collection(COL.settings).doc("properties").get();
  return (snap.data() as Record<string, PropertySettings> | undefined) ?? {};
}

export async function savePropertySettings(slug: string, patch: PropertySettings): Promise<void> {
  if (!PROPERTY_DATA[slug]) throw new UserError("Unknown property.");
  await db().collection(COL.settings).doc("properties").set({ [slug]: patch }, { merge: true });
}

/** Weekend price, special-date prices and long-stay discounts for one property. */
export async function savePriceRules(slug: string, input: { weekendPrice: unknown; seasons: unknown; longStay: unknown }): Promise<void> {
  if (!PROPERTY_DATA[slug]) throw new UserError("Unknown property.");
  const weekendPrice = Math.max(0, Math.round(toNumber(input.weekendPrice)));
  if (weekendPrice > 10_00_000) throw new UserError("Enter a sensible weekend price.");
  const seasons: Season[] = (Array.isArray(input.seasons) ? input.seasons : []).slice(0, 30).map((x: Record<string, unknown>) => ({
    name: clean(x?.name, 60) || "Special dates",
    start: String(x?.start ?? ""),
    end: String(x?.end ?? ""),
    price: Math.round(toNumber(x?.price)),
  }));
  for (const x of seasons) {
    if (!isDate(x.start) || !isDate(x.end)) throw new UserError(`Enter both dates for "${x.name}".`);
    if (x.end < x.start) throw new UserError(`"${x.name}" ends before it starts.`);
    if (x.price <= 0 || x.price > 10_00_000) throw new UserError(`Enter a nightly price for "${x.name}".`);
  }
  const longStay: LongStayDiscount[] = (Array.isArray(input.longStay) ? input.longStay : []).slice(0, 10).map((x: Record<string, unknown>) => ({
    minNights: Math.floor(toNumber(x?.minNights)),
    percent: Math.round(toNumber(x?.percent) * 10) / 10,
  }));
  for (const x of longStay) {
    if (x.minNights < 2 || x.minNights > 365) throw new UserError("Long-stay discounts start from 2 nights.");
    if (x.percent <= 0 || x.percent > 75) throw new UserError("A discount must be between 1% and 75%.");
  }
  // set (not merge) for the list fields, so removed rows go away.
  const ref = db().collection(COL.settings).doc("properties");
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const all = (snap.data() as Record<string, PropertySettings> | undefined) ?? {};
    tx.set(ref, { ...all, [slug]: { ...(all[slug] ?? {}), weekendPrice, seasons: seasons.sort((a, b) => a.start.localeCompare(b.start)), longStay } });
  });
  await logActivity("settings", "Price rules saved", `${propertyName(slug)} · weekend ${weekendPrice ? "₹" + weekendPrice.toLocaleString("en-IN") : "standard"} · ${seasons.length} special date range${seasons.length === 1 ? "" : "s"} · ${longStay.length} long-stay discount${longStay.length === 1 ? "" : "s"}`);
}

export function propertyName(slug: string): string {
  if (slug === "general") return "General";
  return PROPERTY_DATA[slug]?.name ?? slug;
}

export const PROPERTY_SLUGS = Object.keys(PROPERTY_DATA);

export async function getProperties(): Promise<PropertyInfo[]> {
  const settings = await getPropertySettings();
  return PROPERTY_SLUGS.map((slug) => {
    const p = PROPERTY_DATA[slug];
    const s = settings[slug] ?? {};
    const listing = LOCATION_LISTINGS.find((l) => l.slug === slug);
    return {
      slug,
      name: p.name,
      city: p.city,
      bedrooms: p.bedrooms,
      guests: p.guests,
      basePrice: p.price,
      pricePerNight: s.pricePerNight && s.pricePerNight > 0 ? s.pricePerNight : p.price,
      active: s.active !== false,
      image: listing?.image ?? p.collageImages?.[0] ?? "",
      icalUrl: s.icalUrl ?? "",
      bookingIcalUrl: s.bookingIcalUrl ?? "",
      lastSyncAt: s.lastSyncAt,
      lastSyncResult: s.lastSyncResult,
      pricing: {
        base: s.pricePerNight && s.pricePerNight > 0 ? s.pricePerNight : p.price,
        weekendPrice: s.weekendPrice && s.weekendPrice > 0 ? s.weekendPrice : 0,
        seasons: (s.seasons ?? []).filter((x) => isDate(x.start) && isDate(x.end) && x.price > 0),
        longStay: (s.longStay ?? []).filter((x) => x.minNights > 0 && x.percent > 0),
      },
    };
  });
}

export async function getProperty(slug: string): Promise<PropertyInfo | undefined> {
  return (await getProperties()).find((p) => p.slug === slug);
}

/* ------------------------------------------------------------------ bookings & blocks */

export async function listBookings(opts: { property?: string; from?: string; to?: string; includeCancelled?: boolean } = {}): Promise<Booking[]> {
  let q: Query = db().collection(COL.bookings);
  if (opts.property && opts.property !== "all") q = q.where("propertySlug", "==", opts.property);
  let list = rows<Booking>(await q.get());
  if (!opts.includeCancelled) list = list.filter((b) => b.status !== "cancelled");
  if (opts.from && opts.to) list = list.filter((b) => overlaps(b.checkIn, b.checkOut, opts.from!, opts.to!));
  return list.sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.createdAt.localeCompare(b.createdAt));
}

export async function getBooking(id: string): Promise<Booking | undefined> {
  const snap = await db().collection(COL.bookings).doc(id).get();
  return snap.exists ? ({ id: snap.id, ...snap.data() } as Booking) : undefined;
}

export async function listBlocks(opts: { property?: string; from?: string; to?: string } = {}): Promise<Block[]> {
  let q: Query = db().collection(COL.blocks);
  if (opts.property && opts.property !== "all") q = q.where("propertySlug", "==", opts.property);
  let list = rows<Block>(await q.get());
  if (opts.from && opts.to) list = list.filter((b) => overlaps(b.start, b.end, opts.from!, opts.to!));
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

async function readPropertyCalendar(slug: string, tx?: Transaction) {
  const bq = db().collection(COL.bookings).where("propertySlug", "==", slug);
  const kq = db().collection(COL.blocks).where("propertySlug", "==", slug);
  const [bs, ks] = tx ? await Promise.all([tx.get(bq), tx.get(kq)]) : await Promise.all([bq.get(), kq.get()]);
  return {
    bookings: rows<Booking>(bs).filter((b) => b.status !== "cancelled"),
    blocks: rows<Block>(ks),
  };
}

function conflictMessage(
  cal: { bookings: Booking[]; blocks: Block[] },
  checkIn: string,
  checkOut: string,
  ignore: { bookingId?: string; blockId?: string } = {},
): string | null {
  const b = cal.bookings.find((x) => x.id !== ignore.bookingId && overlaps(x.checkIn, x.checkOut, checkIn, checkOut));
  if (b) return `These dates clash with ${b.guestName}'s booking (${b.checkIn} to ${b.checkOut}).`;
  const k = cal.blocks.find((x) => x.id !== ignore.blockId && overlaps(x.start, x.end, checkIn, checkOut));
  if (k) return `These dates are blocked (${k.start} to ${k.end}${k.reason ? ": " + k.reason : ""}).`;
  return null;
}

/** Nights already taken (booked or blocked) for one property between from and to. */
export async function takenNights(slug: string, from: string, to: string): Promise<string[]> {
  const cal = await readPropertyCalendar(slug);
  const set = new Set<string>();
  for (const b of cal.bookings) for (const d of stayNights(b.checkIn, b.checkOut)) if (d >= from && d < to) set.add(d);
  for (const k of cal.blocks) for (const d of stayNights(k.start, k.end)) if (d >= from && d < to) set.add(d);
  return [...set].sort();
}

export type BookingInput = {
  propertySlug: string;
  guestName: string;
  phone?: string;
  email?: string;
  guests?: number | string;
  checkIn: string;
  checkOut: string;
  amount?: number | string;
  amountPaid?: number | string;
  source?: string;
  status?: string;
  notes?: string;
  requestId?: string;
  paymentMethod?: string;
};

async function normaliseBooking(input: BookingInput) {
  const property = await getProperty(clean(input.propertySlug, 60));
  if (!property) throw new UserError("Choose a property.");
  const guestName = clean(input.guestName, 80);
  if (!guestName) throw new UserError("Enter the guest's name.");
  if (!isDate(input.checkIn) || !isDate(input.checkOut)) throw new UserError("Enter check-in and check-out dates.");
  const nights = nightsBetween(input.checkIn, input.checkOut);
  if (nights < 1) throw new UserError("Check-out must be after check-in.");
  if (nights > 120) throw new UserError("A stay can be at most 120 nights.");
  const guests = Math.max(1, Math.floor(toNumber(input.guests) || 1));
  const amountRaw = input.amount === undefined || input.amount === "" ? quoteStay(property.pricing, input.checkIn, input.checkOut).total : toNumber(input.amount);
  const amount = Math.max(0, Math.round(amountRaw));
  const amountPaid = Math.max(0, Math.round(toNumber(input.amountPaid)));
  if (amountPaid > amount) throw new UserError("The advance cannot be more than the total.");
  const source = (SOURCES as readonly string[]).includes(String(input.source)) ? (input.source as BookingSource) : "direct";
  const status = BOOKING_STATUSES.some((s) => s.key === input.status) ? (input.status as BookingStatus) : "confirmed";
  return {
    property,
    data: {
      propertySlug: property.slug,
      guestName,
      phone: clean(input.phone, 30),
      email: clean(input.email, 120),
      guests,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      nights,
      amount,
      amountPaid,
      source,
      status,
      notes: clean(input.notes, 1000),
      ...(input.requestId ? { requestId: input.requestId } : {}),
    },
  };
}

export async function createBooking(input: BookingInput): Promise<string> {
  const { property, data } = await normaliseBooking(input);
  const ref = db().collection(COL.bookings).doc();
  await db().runTransaction(async (tx) => {
    const cal = await readPropertyCalendar(property.slug, tx);
    if (data.status !== "cancelled") {
      const clash = conflictMessage(cal, data.checkIn, data.checkOut);
      if (clash) throw new UserError(clash);
    }
    const payments: Payment[] = data.amountPaid > 0
      ? [{ id: newId(), date: today(), amount: data.amountPaid, kind: "payment", method: clean(input.paymentMethod, 30) || "UPI", note: "Advance", at: now() }]
      : [];
    tx.set(ref, { ...data, payments, depositHeld: 0, createdAt: now(), updatedAt: now() });
  });
  await logActivity("booking", "New booking", `${data.guestName} · ${property.name} · ${data.checkIn} to ${data.checkOut} · ₹${data.amount.toLocaleString("en-IN")}`);
  return ref.id;
}

export async function updateBooking(id: string, input: BookingInput): Promise<void> {
  const existing = await getBooking(id);
  if (!existing) throw new UserError("Booking not found.");
  const { property, data } = await normaliseBooking({ ...input, requestId: existing.requestId });
  const ref = db().collection(COL.bookings).doc(id);
  await db().runTransaction(async (tx) => {
    const cal = await readPropertyCalendar(property.slug, tx);
    if (data.status !== "cancelled") {
      const clash = conflictMessage(cal, data.checkIn, data.checkOut, { bookingId: id });
      if (clash) throw new UserError(clash);
    }
    // Payments are recorded one by one, so editing a booking never changes what was paid.
    const { amountPaid: _ignored, ...rest } = data;
    void _ignored;
    tx.update(ref, { ...rest, updatedAt: now() });
  });
  await logActivity("booking", "Booking updated", `${data.guestName} · ${property.name} · ${data.checkIn} to ${data.checkOut}`);
}

export async function setBookingStatus(id: string, status: BookingStatus): Promise<void> {
  const b = await getBooking(id);
  if (!b) throw new UserError("Booking not found.");
  if (!BOOKING_STATUSES.some((s) => s.key === status)) throw new UserError("Unknown status.");
  if (b.status === "cancelled" && status !== "cancelled") {
    // Re-opening a cancelled booking must not double-book the dates.
    const cal = await readPropertyCalendar(b.propertySlug);
    const clash = conflictMessage(cal, b.checkIn, b.checkOut, { bookingId: id });
    if (clash) throw new UserError(clash);
  }
  await db().collection(COL.bookings).doc(id).update({ status, updatedAt: now() });
  const label = BOOKING_STATUSES.find((s) => s.key === status)?.label ?? status;
  await logActivity("booking", status === "cancelled" ? "Booking cancelled" : `Marked ${label.toLowerCase()}`, `${b.guestName} · ${propertyName(b.propertySlug)} · ${b.checkIn}`);
}

const newId = () => db().collection("_ids").doc().id;

export function bookingLedger(b: Booking) {
  const list = ledgerOf(b);
  return { payments: list, ...totalsOf(list) };
}

export async function addPayment(id: string, input: { amount: unknown; kind?: unknown; method?: unknown; date?: unknown; note?: unknown }): Promise<void> {
  const kind = (PAYMENT_KINDS.some((k) => k.key === input.kind) ? input.kind : "payment") as PaymentKind;
  const amount = Math.round(toNumber(input.amount));
  if (amount <= 0) throw new UserError("Enter an amount above zero.");
  const date = isDate(input.date) ? input.date : today();
  const ref = db().collection(COL.bookings).doc(id);
  let b: Booking | undefined;
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new UserError("Booking not found.");
    b = { id, ...snap.data() } as Booking;
    const list = ledgerOf(b);
    const t = totalsOf(list);
    if (kind === "payment" && amount > b.amount - t.amountPaid) throw new UserError(`Only ₹${Math.max(0, b.amount - t.amountPaid).toLocaleString("en-IN")} is still due.`);
    if (kind === "refund" && amount > t.amountPaid) throw new UserError(`You can refund at most the ₹${t.amountPaid.toLocaleString("en-IN")} received.`);
    if (kind === "deposit_return" && amount > t.depositHeld) throw new UserError(`Only ₹${t.depositHeld.toLocaleString("en-IN")} deposit is held.`);
    list.push({ id: newId(), date, amount, kind, method: clean(input.method, 30) || "UPI", note: clean(input.note, 200), at: now() });
    const tt = totalsOf(list);
    tx.update(ref, { payments: list, amountPaid: tt.amountPaid, depositHeld: tt.depositHeld, updatedAt: now() });
  });
  const label = PAYMENT_KINDS.find((k) => k.key === kind)!.label;
  await logActivity("booking", label, `₹${amount.toLocaleString("en-IN")} · ${b!.guestName} · ${propertyName(b!.propertySlug)}`);
}

/** Kept for older callers: a plain payment received. */
export async function recordPayment(id: string, amount: number, method = "UPI"): Promise<void> {
  await addPayment(id, { amount, kind: "payment", method });
}

export async function removePayment(bookingId: string, paymentId: string): Promise<void> {
  const ref = db().collection(COL.bookings).doc(bookingId);
  let removed: Payment | undefined;
  let b: Booking | undefined;
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new UserError("Booking not found.");
    b = { id: bookingId, ...snap.data() } as Booking;
    const list = ledgerOf(b);
    removed = list.find((p) => p.id === paymentId);
    if (!removed) throw new UserError("That entry is already gone.");
    const next = list.filter((p) => p.id !== paymentId);
    const t = totalsOf(next);
    if (t.amountPaid < 0 || t.depositHeld < 0) throw new UserError("Remove the refund or deposit return that depends on this entry first.");
    tx.update(ref, { payments: next, amountPaid: t.amountPaid, depositHeld: t.depositHeld, updatedAt: now() });
  });
  await logActivity("booking", "Payment entry removed", `₹${removed!.amount.toLocaleString("en-IN")} · ${b!.guestName}`);
}

export async function saveCheckin(id: string, input: Partial<CheckinInfo> & { guests?: unknown; markCheckedIn?: boolean }): Promise<void> {
  const b = await getBooking(id);
  if (!b) throw new UserError("Booking not found.");
  const info = cleanCheckin(input as Record<string, unknown>, b.checkinInfo);
  if (isForeign(info) && !info.passportNumber && input.markCheckedIn) throw new UserError("Foreign guest: enter the passport number (needed for Form C).");
  const guests = Math.max(1, Math.floor(toNumber(input.guests) || b.guests));
  const patch: Record<string, unknown> = { checkinInfo: info, guests, updatedAt: now() };
  if (input.markCheckedIn) {
    if (b.status === "cancelled") throw new UserError("This booking is cancelled.");
    patch.status = "checked_in";
  }
  await db().collection(COL.bookings).doc(id).update(patch);
  await logActivity("booking", input.markCheckedIn ? "Checked in" : "Check-in details saved", `${b.guestName} · ${propertyName(b.propertySlug)}${info.idType ? " · " + info.idType : ""}${isForeign(info) ? " · foreign guest" : ""}`);
}

/** Record that Form C was filed on the FRRO site (or clear it). */
export async function setFormC(id: string, ref: string): Promise<void> {
  const b = await getBooking(id);
  if (!b) throw new UserError("Booking not found.");
  const r = clean(ref, 60);
  const info = { ...(b.checkinInfo ?? cleanCheckin({})), formCRef: r, formCFiledAt: r ? now() : "" };
  await db().collection(COL.bookings).doc(id).update({ checkinInfo: info, updatedAt: now() });
  await logActivity("register", r ? "Form C marked as filed" : "Form C mark removed", `${b.guestName} · ${propertyName(b.propertySlug)}${r ? " · ref " + r : ""}`);
}

export async function deleteBooking(id: string): Promise<string | void> {
  const b = await getBooking(id);
  if (!b) return;
  const label = `${b.guestName} · ${propertyName(b.propertySlug)} · ${b.checkIn} to ${b.checkOut}`;
  const trashId = await moveToTrash(COL.bookings, id, "Booking", label);
  await logActivity("booking", "Booking moved to trash", label);
  return trashId;
}

export async function createBlock(input: { propertySlug: string; start: string; end: string; reason?: string }): Promise<string> {
  const property = await getProperty(clean(input.propertySlug, 60));
  if (!property) throw new UserError("Choose a property.");
  if (!isDate(input.start) || !isDate(input.end)) throw new UserError("Enter the first and last date.");
  // The form asks for the last blocked night; store the block as [start, last + 1).
  const end = addDays(input.end, 1);
  if (end <= input.start) throw new UserError("The last date must be on or after the first date.");
  const reason = clean(input.reason, 200);
  const ref = db().collection(COL.blocks).doc();
  await db().runTransaction(async (tx) => {
    const cal = await readPropertyCalendar(property.slug, tx);
    const clash = conflictMessage(cal, input.start, end);
    if (clash) throw new UserError(clash);
    tx.set(ref, { propertySlug: property.slug, start: input.start, end, reason, source: "manual", createdAt: now() });
  });
  await logActivity("block", "Dates blocked", `${property.name} · ${input.start} to ${input.end}${reason ? " · " + reason : ""}`);
  return ref.id;
}

export async function deleteBlock(id: string): Promise<string | void> {
  const snap = await db().collection(COL.blocks).doc(id).get();
  if (!snap.exists) return;
  const k = snap.data() as Block;
  const label = `${propertyName(k.propertySlug)} · ${k.start} to ${addDays(k.end, -1)}${k.reason ? " · " + k.reason : ""}`;
  const trashId = await moveToTrash(COL.blocks, id, "Blocked dates", label);
  await logActivity("block", "Block removed", label);
  return trashId;
}

/** Replace a property's Airbnb blocks with the dates from its calendar link. */
/** Replace the blocks imported from one site's calendar (Airbnb or Booking.com) with a fresh copy. */
export async function replaceImportedBlocks(slug: string, source: "airbnb" | "booking", events: { start: string; end: string; uid: string; summary: string }[]): Promise<number> {
  const old = await db().collection(COL.blocks).where("propertySlug", "==", slug).where("source", "==", source).get();
  const batch = db().batch();
  old.docs.forEach((d) => batch.delete(d.ref));
  const from = addDays(today(), -60);
  let count = 0;
  for (const e of events) {
    if (!isDate(e.start) || !isDate(e.end) || e.end <= e.start || e.end < from) continue;
    // Our own feed, read back by the other site and exported again, must not block our bookings twice.
    if (e.uid.endsWith("@aeraliving")) continue;
    batch.set(db().collection(COL.blocks).doc(), {
      propertySlug: slug,
      start: e.start,
      end: e.end,
      reason: e.summary || (source === "airbnb" ? "Airbnb" : "Booking.com"),
      source,
      externalId: e.uid,
      createdAt: now(),
    });
    count++;
  }
  await batch.commit();
  return count;
}

export const replaceAirbnbBlocks = (slug: string, events: { start: string; end: string; uid: string; summary: string }[]) => replaceImportedBlocks(slug, "airbnb", events);

/* ------------------------------------------------------------------ website booking requests */

export async function createRequest(input: Record<string, unknown>): Promise<{ id: string; nights: number; quote: number; propertyName: string }> {
  const property = await getProperty(clean(input.propertySlug, 60));
  if (!property || !property.active) throw new UserError("Please choose a property.");
  const name = clean(input.name, 80);
  const phone = clean(input.phone, 30);
  const email = clean(input.email, 120);
  if (!name) throw new UserError("Please enter your name.");
  if (!/^[+\d][\d\s-]{6,18}$/.test(phone)) throw new UserError("Please enter a valid phone number.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError("Please enter a valid email or leave it empty.");
  const checkIn = String(input.checkIn ?? "");
  const checkOut = String(input.checkOut ?? "");
  if (!isDate(checkIn) || !isDate(checkOut)) throw new UserError("Please choose check-in and check-out dates.");
  if (checkIn < today()) throw new UserError("Check-in cannot be in the past.");
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1 || nights > 60) throw new UserError("Please choose between 1 and 60 nights.");
  const guests = Math.floor(toNumber(input.guests) || 1);
  if (guests < 1 || guests > property.guests) throw new UserError(`${property.name} hosts up to ${property.guests} guests.`);
  const cal = await readPropertyCalendar(property.slug);
  if (conflictMessage(cal, checkIn, checkOut)) throw new UserError("Sorry, some of these nights are already taken. Please pick other dates.");

  // Simple flood guard: at most 5 open requests from one phone number.
  const open = await db().collection(COL.requests).where("phone", "==", phone).where("status", "==", "new").get();
  if (open.size >= 5) throw new UserError("We already have several requests from this number. We will call you soon.");

  const quote = quoteStay(property.pricing, checkIn, checkOut).total;
  const ref = await db().collection(COL.requests).add({
    propertySlug: property.slug,
    name,
    phone,
    email,
    guests,
    checkIn,
    checkOut,
    nights,
    quote,
    message: clean(input.message, 1000),
    status: "new",
    createdAt: now(),
  });
  await logActivity("request", "New website request", `${name} · ${property.name} · ${checkIn} to ${checkOut} · ${guests} guests`);
  return { id: ref.id, nights, quote, propertyName: property.name };
}

export async function listRequests(status?: string): Promise<BookingRequest[]> {
  const list = rows<BookingRequest>(await db().collection(COL.requests).get());
  return list.filter((r) => !status || r.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function acceptRequest(id: string, amount?: number): Promise<string> {
  const ref = db().collection(COL.requests).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new UserError("Request not found.");
  const r = { id, ...snap.data() } as BookingRequest;
  if (r.status !== "new") throw new UserError("This request was already handled.");
  const bookingId = await createBooking({
    propertySlug: r.propertySlug,
    guestName: r.name,
    phone: r.phone,
    email: r.email,
    guests: r.guests,
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    amount: amount ?? r.quote,
    amountPaid: 0,
    source: "website",
    status: "confirmed",
    notes: r.message,
    requestId: id,
  });
  await ref.update({ status: "accepted", bookingId, handledAt: now() });
  await logActivity("request", "Request accepted", `${r.name} · ${propertyName(r.propertySlug)} · ${r.checkIn}`);
  return bookingId;
}

export async function declineRequest(id: string): Promise<void> {
  const ref = db().collection(COL.requests).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new UserError("Request not found.");
  const r = snap.data() as BookingRequest;
  await ref.update({ status: "declined", handledAt: now() });
  await logActivity("request", "Request declined", `${r.name} · ${propertyName(r.propertySlug)} · ${r.checkIn}`);
}

/* ------------------------------------------------------------------ expenses & other income */

export async function listExpenses(opts: { from?: string; to?: string; property?: string } = {}): Promise<Expense[]> {
  let list = rows<Expense>(await db().collection(COL.expenses).get());
  if (opts.from && opts.to) list = list.filter((e) => e.date >= opts.from! && e.date < opts.to!);
  if (opts.property && opts.property !== "all") list = list.filter((e) => e.propertySlug === opts.property);
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export async function createExpense(input: Record<string, unknown>, receipt?: Receipt | null): Promise<string> {
  const amount = Math.round(toNumber(input.amount) * 100) / 100;
  if (amount <= 0) throw new UserError("Enter the amount.");
  const date = String(input.date ?? "");
  if (!isDate(date)) throw new UserError("Enter the date.");
  const category = clean(input.category, 60) || "Other";
  const propertySlug = clean(input.propertySlug, 60) || "general";
  if (propertySlug !== "general" && !PROPERTY_DATA[propertySlug]) throw new UserError("Unknown property.");
  if (receipt && receipt.dataUrl.length > 900_000) throw new UserError("The receipt picture is too large. Try a smaller photo.");
  const ref = db().collection(COL.expenses).doc();
  const data = {
    date,
    amount,
    category,
    merchant: clean(input.merchant, 120),
    propertySlug,
    paymentMethod: clean(input.paymentMethod, 30) || "UPI",
    paidBy: clean(input.paidBy, 60),
    notes: clean(input.notes, 500),
    hasReceipt: Boolean(receipt),
    ...(receipt ? { receiptName: clean(receipt.name, 120) } : {}),
    createdAt: now(),
  };
  const batch = db().batch();
  batch.set(ref, data);
  if (receipt) batch.set(db().collection("receipts").doc(ref.id), { name: clean(receipt.name, 120), type: clean(receipt.type, 40), dataUrl: receipt.dataUrl });
  await batch.commit();
  await logActivity("expense", receipt ? "Receipt uploaded" : "Expense added", `₹${amount.toLocaleString("en-IN")} · ${category}${data.merchant ? " · " + data.merchant : ""} · ${propertyName(propertySlug)}`);
  return ref.id;
}

export async function getReceipt(expenseId: string): Promise<Receipt | undefined> {
  const snap = await db().collection("receipts").doc(expenseId).get();
  return snap.exists ? (snap.data() as Receipt) : undefined;
}

export async function deleteExpense(id: string): Promise<string | void> {
  const snap = await db().collection(COL.expenses).doc(id).get();
  if (!snap.exists) return;
  const e = snap.data() as Expense;
  const label = `₹${e.amount.toLocaleString("en-IN")} · ${e.category}${e.merchant ? " · " + e.merchant : ""} · ${e.date}`;
  const trashId = await moveToTrash(COL.expenses, id, "Expense", label, e.hasReceipt);
  await logActivity("expense", "Expense moved to trash", label);
  return trashId;
}

export async function listIncome(opts: { from?: string; to?: string; property?: string } = {}): Promise<Income[]> {
  let list = rows<Income>(await db().collection(COL.income).get());
  if (opts.from && opts.to) list = list.filter((e) => e.date >= opts.from! && e.date < opts.to!);
  if (opts.property && opts.property !== "all") list = list.filter((e) => e.propertySlug === opts.property);
  return list.sort((a, b) => b.date.localeCompare(a.date));
}

export async function createIncome(input: Record<string, unknown>): Promise<void> {
  const amount = Math.round(toNumber(input.amount));
  if (amount <= 0) throw new UserError("Enter the amount.");
  const date = String(input.date ?? "");
  if (!isDate(date)) throw new UserError("Enter the date.");
  const description = clean(input.description, 160);
  if (!description) throw new UserError("Say what the income is for.");
  const propertySlug = clean(input.propertySlug, 60) || "general";
  await db().collection(COL.income).add({ date, amount, description, propertySlug, createdAt: now() });
  await logActivity("income", "Other income added", `₹${amount.toLocaleString("en-IN")} · ${description}`);
}

export async function deleteIncome(id: string): Promise<string | void> {
  const snap = await db().collection(COL.income).doc(id).get();
  if (!snap.exists) return;
  const i = snap.data() as Income;
  const label = `₹${i.amount.toLocaleString("en-IN")} · ${i.description} · ${i.date}`;
  const trashId = await moveToTrash(COL.income, id, "Other income", label);
  await logActivity("income", "Other income moved to trash", label);
  return trashId;
}

/* ------------------------------------------------------------------ invoices */

export function invoiceTotals(items: InvoiceItem[], gstPercent: number) {
  const subtotal = Math.round(items.reduce((s, i) => s + i.qty * i.rate, 0) * 100) / 100;
  const tax = Math.round(subtotal * gstPercent) / 100;
  return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
}

export async function listInvoices(): Promise<Invoice[]> {
  return rows<Invoice>(await db().collection(COL.invoices).get()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getInvoice(id: string): Promise<Invoice | undefined> {
  const snap = await db().collection(COL.invoices).doc(id).get();
  return snap.exists ? ({ id: snap.id, ...snap.data() } as Invoice) : undefined;
}

export async function createInvoice(input: {
  bookingId?: string;
  billTo: Record<string, unknown>;
  items: { description: unknown; qty: unknown; rate: unknown }[];
  gstPercent: unknown;
  issueDate: unknown;
  dueDate: unknown;
  notes: unknown;
}): Promise<string> {
  const billTo = {
    name: clean(input.billTo?.name, 120),
    phone: clean(input.billTo?.phone, 30),
    email: clean(input.billTo?.email, 120),
    address: clean(input.billTo?.address, 300),
  };
  if (!billTo.name) throw new UserError("Enter who the invoice is for.");
  const items: InvoiceItem[] = (input.items ?? [])
    .map((i) => ({ description: clean(i.description, 200), qty: Math.max(0, toNumber(i.qty)), rate: Math.max(0, toNumber(i.rate)) }))
    .filter((i) => i.description && i.qty > 0)
    .slice(0, 30);
  if (!items.length) throw new UserError("Add at least one line.");
  const gstPercent = Math.min(28, Math.max(0, toNumber(input.gstPercent)));
  const issueDate = isDate(input.issueDate) ? input.issueDate : today();
  const dueDate = isDate(input.dueDate) ? input.dueDate : issueDate;
  const totals = invoiceTotals(items, gstPercent);
  const ref = db().collection(COL.invoices).doc();
  const businessRef = db().collection(COL.settings).doc("business");
  let number = "";
  await db().runTransaction(async (tx) => {
    const bs = await tx.get(businessRef);
    const business = { ...DEFAULT_BUSINESS, ...(bs.data() as Partial<BusinessSettings> | undefined) };
    number = `${business.invoicePrefix}${String(business.nextInvoiceNumber).padStart(4, "0")}`;
    tx.set(businessRef, { nextInvoiceNumber: business.nextInvoiceNumber + 1 }, { merge: true });
    tx.set(ref, {
      number,
      ...(input.bookingId ? { bookingId: clean(input.bookingId, 60) } : {}),
      billTo,
      items,
      gstPercent,
      ...totals,
      status: "draft",
      issueDate,
      dueDate,
      notes: clean(input.notes, 1000),
      createdAt: now(),
    });
  });
  await logActivity("invoice", "Invoice created", `${number} · ${billTo.name} · ₹${totals.total.toLocaleString("en-IN")}`);
  return ref.id;
}

export async function setInvoiceStatus(id: string, status: InvoiceStatus): Promise<void> {
  const inv = await getInvoice(id);
  if (!inv) throw new UserError("Invoice not found.");
  await db().collection(COL.invoices).doc(id).update({ status });
  await logActivity("invoice", `Invoice marked ${status}`, `${inv.number} · ${inv.billTo.name}`);
}

export async function deleteInvoice(id: string): Promise<string | void> {
  const inv = await getInvoice(id);
  if (!inv) return;
  const label = `${inv.number} · ${inv.billTo.name} · ₹${inv.total.toLocaleString("en-IN")}`;
  const trashId = await moveToTrash(COL.invoices, id, "Invoice", label);
  await logActivity("invoice", "Invoice moved to trash", label);
  return trashId;
}

/* ------------------------------------------------------------------ reviews */

export async function listReviews(status?: ReviewStatus): Promise<Review[]> {
  const list = rows<Review>(await db().collection(COL.reviews).get());
  return list.filter((r) => !status || r.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createReview(input: Record<string, unknown>): Promise<void> {
  const name = clean(input.name, 60);
  const text = clean(input.text, 1500);
  const rating = Math.round(toNumber(input.rating));
  const propertySlug = clean(input.propertySlug, 60);
  if (!name) throw new UserError("Please enter your name.");
  if (rating < 1 || rating > 5) throw new UserError("Please choose a rating from 1 to 5 stars.");
  if (text.length < 10) throw new UserError("Please write a few words about your stay.");
  if (propertySlug && !PROPERTY_DATA[propertySlug]) throw new UserError("Unknown property.");
  const pending = await db().collection(COL.reviews).where("status", "==", "pending").get();
  if (pending.size >= 200) throw new UserError("We are reviewing many submissions right now. Please try again later.");
  await db().collection(COL.reviews).add({ name, text, rating, propertySlug, status: "pending", createdAt: now() });
  await logActivity("review", "New review waiting", `${name} · ${rating}★${propertySlug ? " · " + propertyName(propertySlug) : ""}`);
}

export async function setReviewStatus(id: string, status: ReviewStatus): Promise<void> {
  const ref = db().collection(COL.reviews).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new UserError("Review not found.");
  await ref.update({ status });
  await logActivity("review", status === "approved" ? "Review published" : status === "hidden" ? "Review hidden" : "Review moved back", (snap.data() as Review).name);
}

export async function deleteReview(id: string): Promise<string | void> {
  const snap = await db().collection(COL.reviews).doc(id).get();
  if (!snap.exists) return;
  const r = snap.data() as Review;
  const label = `${r.name} · ${r.rating}★`;
  const trashId = await moveToTrash(COL.reviews, id, "Review", label);
  await logActivity("review", "Review moved to trash", label);
  return trashId;
}

/* ------------------------------------------------------------------ backup */

export async function exportAll(): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = { exportedAt: now() };
  for (const name of [...Object.values(COL), "receipts", "trash_receipts"]) {
    let list = rows<Record<string, unknown>>(await db().collection(name).get());
    // Never put the password hash in a backup file.
    if (name === COL.settings) list = list.filter((d) => d.id !== "auth");
    out[name] = list;
  }
  return out;
}

/* ------------------------------------------------------------------ trash (undo deletes for 30 days) */

const TRASH_DAYS = 30;

async function moveToTrash(collection: string, id: string, kind: string, label: string, withReceipt = false): Promise<string> {
  const ref = db().collection(collection).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new UserError("Already deleted.");
  const tRef = db().collection(COL.trash).doc();
  const batch = db().batch();
  batch.set(tRef, { collection, docId: id, kind, label, data: snap.data(), hasReceipt: withReceipt, deletedAt: now() });
  batch.delete(ref);
  if (withReceipt) {
    const r = await db().collection("receipts").doc(id).get();
    if (r.exists) {
      batch.set(db().collection("trash_receipts").doc(tRef.id), r.data()!);
      batch.delete(r.ref);
    }
  }
  await batch.commit();
  return tRef.id;
}

/** Items in the trash, newest first. Anything older than 30 days is removed for good on the way. */
export async function listTrash(): Promise<TrashItem[]> {
  const list = rows<TrashItem>(await db().collection(COL.trash).get());
  const cutoff = new Date(Date.now() - TRASH_DAYS * 86_400_000).toISOString();
  const old = list.filter((t) => t.deletedAt < cutoff);
  if (old.length) {
    const batch = db().batch();
    for (const t of old) {
      batch.delete(db().collection(COL.trash).doc(t.id));
      batch.delete(db().collection("trash_receipts").doc(t.id));
    }
    await batch.commit();
  }
  return list.filter((t) => t.deletedAt >= cutoff).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

const TRASH_AREA: Record<string, Area> = {
  [COL.bookings]: "front",
  [COL.blocks]: "front",
  [COL.reviews]: "front",
  [COL.expenses]: "money",
  [COL.income]: "money",
  [COL.invoices]: "money",
  [COL.maintenance]: "ops",
  [COL.tasks]: "ops",
  [COL.supplies]: "ops",
};

export async function restoreFromTrash(trashId: string, role: Role = "owner"): Promise<void> {
  const tRef = db().collection(COL.trash).doc(trashId);
  const snap = await tRef.get();
  if (!snap.exists) throw new UserError("This item is no longer in the trash.");
  const t = { id: trashId, ...snap.data() } as TrashItem;
  if (!can({ role }, TRASH_AREA[t.collection] ?? "owner")) throw new UserError("Your account can't restore this. Ask the owner.");
  const target = db().collection(t.collection).doc(t.docId);
  if ((await target.get()).exists) throw new UserError("It has already been restored.");
  const data = t.data as Record<string, unknown>;
  // Restoring a booking or block must not double-book the dates.
  if (t.collection === COL.bookings && data.status !== "cancelled") {
    const cal = await readPropertyCalendar(String(data.propertySlug));
    const clash = conflictMessage(cal, String(data.checkIn), String(data.checkOut));
    if (clash) throw new UserError(`Can't restore: ${clash.charAt(0).toLowerCase()}${clash.slice(1)}`);
  }
  if (t.collection === COL.blocks) {
    const cal = await readPropertyCalendar(String(data.propertySlug));
    const clash = conflictMessage(cal, String(data.start), String(data.end));
    if (clash) throw new UserError(`Can't restore: ${clash.charAt(0).toLowerCase()}${clash.slice(1)}`);
  }
  const batch = db().batch();
  batch.set(target, data);
  batch.delete(tRef);
  if (t.hasReceipt) {
    const r = await db().collection("trash_receipts").doc(trashId).get();
    if (r.exists) {
      batch.set(db().collection("receipts").doc(t.docId), r.data()!);
      batch.delete(r.ref);
    }
  }
  await batch.commit();
  await logActivity("trash", `${t.kind} restored`, t.label);
}

export async function deleteForever(trashId: string): Promise<void> {
  const tRef = db().collection(COL.trash).doc(trashId);
  const snap = await tRef.get();
  if (!snap.exists) return;
  const t = snap.data() as TrashItem;
  await Promise.all([tRef.delete(), db().collection("trash_receipts").doc(trashId).delete()]);
  await logActivity("trash", `${t.kind} deleted for good`, t.label);
}

/* ------------------------------------------------------------------ guest notes and blacklist */

function guestDocId(key: string): string {
  return Buffer.from(key).toString("base64url").slice(0, 300);
}

export async function listGuestProfiles(): Promise<Map<string, GuestProfile>> {
  const list = rows<GuestProfile & { id: string }>(await db().collection(COL.guests).get());
  return new Map(list.map((g) => [g.key, g]));
}

export async function saveGuestProfile(input: { key: string; name: unknown; phone: unknown; notes: unknown; blacklisted: unknown; reason: unknown }): Promise<void> {
  const key = clean(input.key, 200);
  if (!key) throw new UserError("Unknown guest.");
  const blacklisted = Boolean(input.blacklisted);
  const reason = clean(input.reason, 300);
  if (blacklisted && !reason) throw new UserError("Say why this guest is blacklisted, so you remember later.");
  const profile: GuestProfile = {
    key,
    name: clean(input.name, 80),
    phone: clean(input.phone, 30),
    notes: clean(input.notes, 2000),
    blacklisted,
    reason: blacklisted ? reason : "",
    updatedAt: now(),
  };
  const ref = db().collection(COL.guests).doc(guestDocId(key));
  const before = (await ref.get()).data() as GuestProfile | undefined;
  await ref.set(profile);
  if (Boolean(before?.blacklisted) !== blacklisted) {
    await logActivity("guest", blacklisted ? "Guest blacklisted" : "Guest removed from blacklist", `${profile.name}${blacklisted ? " · " + reason : ""}`);
  } else {
    await logActivity("guest", "Guest notes saved", profile.name);
  }
}

/** The saved profile (notes, blacklist) for whoever has this phone, email or name. */
export async function findGuest(phone: string, email = "", name = ""): Promise<GuestProfile | undefined> {
  const key = guestKey(phone, email, name);
  const snap = await db().collection(COL.guests).doc(guestDocId(key)).get();
  return snap.exists ? (snap.data() as GuestProfile) : undefined;
}

/* ------------------------------------------------------------------ housekeeping */

export async function listHousekeeping(date: string): Promise<Map<string, HousekeepingEntry>> {
  const snap = await db().collection(COL.housekeeping).where("date", "==", date).get();
  return new Map(rows<HousekeepingEntry>(snap).map((h) => [h.propertySlug, h]));
}

export async function setHousekeeping(slug: string, date: string, status: HousekeepingStatus, note?: string): Promise<void> {
  if (!PROPERTY_DATA[slug]) throw new UserError("Unknown property.");
  if (!isDate(date)) throw new UserError("Unknown date.");
  if (!HOUSEKEEPING_STATUSES.some((s) => s.key === status)) throw new UserError("Unknown status.");
  const ref = db().collection(COL.housekeeping).doc(`${slug}_${date}`);
  await ref.set({ propertySlug: slug, date, status, note: clean(note, 300), updatedAt: now() }, { merge: true });
  const label = HOUSEKEEPING_STATUSES.find((s) => s.key === status)!.label;
  await logActivity("housekeeping", `Room marked: ${label.toLowerCase()}`, `${propertyName(slug)} · ${date}`);
}

/* ------------------------------------------------------------------ maintenance */

export async function listMaintenance(): Promise<MaintenanceTask[]> {
  const order = { urgent: 0, normal: 1, low: 2 } as const;
  return rows<MaintenanceTask>(await db().collection(COL.maintenance).get()).sort(
    (a, b) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1) || order[a.priority] - order[b.priority] || b.createdAt.localeCompare(a.createdAt),
  );
}

export async function createMaintenance(input: Record<string, unknown>): Promise<string> {
  const propertySlug = clean(input.propertySlug, 60);
  if (!PROPERTY_DATA[propertySlug]) throw new UserError("Choose a property.");
  const title = clean(input.title, 120);
  if (!title) throw new UserError("Say what needs fixing.");
  const priority = ["low", "normal", "urgent"].includes(String(input.priority)) ? String(input.priority) : "normal";
  const ref = await db().collection(COL.maintenance).add({
    propertySlug,
    title,
    details: clean(input.details, 1000),
    priority,
    status: "open",
    cost: 0,
    createdAt: now(),
  });
  await logActivity("maintenance", "Repair job added", `${propertyName(propertySlug)} · ${title}${priority === "urgent" ? " · urgent" : ""}`);
  return ref.id;
}

/** Mark a job fixed (optionally adding what it cost as an expense) or open again. */
export async function setMaintenanceStatus(id: string, status: "open" | "fixed", cost?: unknown, method?: unknown): Promise<void> {
  const ref = db().collection(COL.maintenance).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new UserError("Job not found.");
  const m = snap.data() as MaintenanceTask;
  const amount = Math.max(0, Math.round(toNumber(cost)));
  if (status === "fixed") {
    await ref.update({ status, fixedAt: now(), cost: amount });
    if (amount > 0) {
      await createExpense({ date: today(), amount, category: "Repairs & maintenance", merchant: "", propertySlug: m.propertySlug, paymentMethod: (PAYMENT_METHODS as readonly string[]).includes(String(method)) ? String(method) : "Cash", notes: m.title });
    }
    await logActivity("maintenance", "Repair job fixed", `${propertyName(m.propertySlug)} · ${m.title}${amount ? ` · ₹${amount.toLocaleString("en-IN")}` : ""}`);
  } else {
    await ref.update({ status: "open", fixedAt: null });
    await logActivity("maintenance", "Repair job opened again", `${propertyName(m.propertySlug)} · ${m.title}`);
  }
}

export async function deleteMaintenance(id: string): Promise<string | void> {
  const snap = await db().collection(COL.maintenance).doc(id).get();
  if (!snap.exists) return;
  const m = snap.data() as MaintenanceTask;
  const label = `${propertyName(m.propertySlug)} · ${m.title}`;
  const trashId = await moveToTrash(COL.maintenance, id, "Repair job", label);
  await logActivity("maintenance", "Repair job moved to trash", label);
  return trashId;
}

/* ------------------------------------------------------------------ WhatsApp message templates */

export const DEFAULT_TEMPLATES: MessageTemplates = {
  confirmation:
    "Hi {name}, your stay at {property} is confirmed for {checkIn} to {checkOut} ({nights}). Total {amount}, paid {paid}, balance {due}. Check-in is from 2 PM and check-out by 11 AM. – {business}",
  directions:
    "Hi {name}, here is the location of {property}: {mapLink}\nCheck-in is from 2 PM. Please share a photo ID on arrival. Call us on {phone} if you need help finding us. – {business}",
  reminder:
    "Hi {name}, looking forward to hosting you at {property} tomorrow ({checkIn}). Please let us know your arrival time. Location: {mapLink} – {business}",
  payment:
    "Hi {name}, a gentle reminder that {due} is pending for your stay at {property} ({checkIn} to {checkOut}). You can pay by UPI or bank transfer. Thank you! – {business}",
  thanks:
    "Hi {name}, thank you for staying at {property}! We hope you enjoyed it. If you have a minute, we'd love a review: {reviewLink} – {business}",
};

export async function getTemplates(): Promise<MessageTemplates> {
  const snap = await db().collection(COL.settings).doc("templates").get();
  const saved = (snap.data() as Partial<MessageTemplates> | undefined) ?? {};
  const out = { ...DEFAULT_TEMPLATES };
  for (const k of Object.keys(TEMPLATE_LABELS) as TemplateKey[]) if (saved[k]?.trim()) out[k] = saved[k]!;
  return out;
}

export async function saveTemplates(input: Partial<Record<string, unknown>>): Promise<void> {
  const patch: Partial<MessageTemplates> = {};
  for (const k of Object.keys(TEMPLATE_LABELS) as TemplateKey[]) {
    const v = clean(input[k], 1500);
    patch[k] = v || DEFAULT_TEMPLATES[k];
  }
  await db().collection(COL.settings).doc("templates").set(patch);
  await logActivity("settings", "Message templates saved", "WhatsApp texts");
}

/* ------------------------------------------------------------------ staff accounts */

export async function listStaff(): Promise<StaffMember[]> {
  return rows<StaffMember>(await db().collection(COL.staff).get()).sort((a, b) => a.name.localeCompare(b.name));
}

function staffRole(v: unknown): StaffRole {
  if (v === "manager" || v === "housekeeping") return v;
  throw new UserError("Choose a role.");
}

function checkNewPassword(pw: string): string {
  const p = pw.trim();
  if (p.length < 8) throw new UserError("Use a password of at least 8 characters.");
  return p;
}

export async function createStaff(input: { name: unknown; username: unknown; role: unknown; password: unknown }): Promise<string> {
  const name = clean(input.name, 60);
  const username = clean(input.username, 30).toLowerCase();
  if (!name) throw new UserError("Enter a name.");
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new UserError("Username: 3 to 30 letters, numbers, dots, dashes or underscores, no spaces.");
  if (username === "owner") throw new UserError("Choose another username.");
  const role = staffRole(input.role);
  const pw = checkNewPassword(String(input.password ?? ""));
  const taken = await db().collection(COL.staff).where("username", "==", username).limit(1).get();
  if (!taken.empty) throw new UserError("That username is taken.");
  const ref = db().collection(COL.staff).doc();
  const member: Omit<StaffMember, "id"> = { name, username, role, active: true, ...hashStaffPassword(pw), createdAt: now() };
  await ref.set(member);
  await logActivity("staff", "Staff account added", `${name} · ${username} · ${role}`);
  return ref.id;
}

export async function updateStaff(id: string, input: { name?: unknown; role?: unknown; active?: unknown; password?: unknown }): Promise<void> {
  const ref = db().collection(COL.staff).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new UserError("This staff account no longer exists.");
  const m = { id, ...snap.data() } as StaffMember;
  const patch: Partial<StaffMember> = {};
  const changes: string[] = [];
  if (input.name !== undefined) {
    const name = clean(input.name, 60);
    if (!name) throw new UserError("Enter a name.");
    if (name !== m.name) (patch.name = name), changes.push("name");
  }
  if (input.role !== undefined) {
    const role = staffRole(input.role);
    if (role !== m.role) (patch.role = role), changes.push(`role → ${role}`);
  }
  if (input.active !== undefined && Boolean(input.active) !== m.active) {
    patch.active = Boolean(input.active);
    patch.version = hashStaffPassword("x").version; // signs them out
    changes.push(patch.active ? "turned on" : "turned off");
  }
  if (input.password) {
    Object.assign(patch, hashStaffPassword(checkNewPassword(String(input.password))));
    changes.push("new password");
  }
  if (!changes.length) return;
  await ref.update(patch);
  forgetStaff(id);
  await logActivity("staff", "Staff account changed", `${patch.name ?? m.name} · ${changes.join(", ")}`);
}

export async function deleteStaff(id: string): Promise<void> {
  const ref = db().collection(COL.staff).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return;
  await ref.delete();
  forgetStaff(id);
  await logActivity("staff", "Staff account removed", String(snap.data()?.name ?? ""));
}

export async function touchStaffLogin(id: string): Promise<void> {
  await db().collection(COL.staff).doc(id).update({ lastLoginAt: now() });
}

/* ------------------------------------------------------------------ reminders (to-dos) */

const TASK_ROLES = ["anyone", "owner", "manager", "housekeeping"] as const;

/** Which reminders a role sees: their own and "anyone"; the owner sees all. */
export function taskVisibleTo(t: Task, role: Role): boolean {
  return role === "owner" || t.forRole === "anyone" || t.forRole === role || (role === "manager" && t.forRole === "housekeeping");
}

export async function listTasks(): Promise<Task[]> {
  return rows<Task>(await db().collection(COL.tasks).get()).sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due) || a.createdAt.localeCompare(b.createdAt));
}

export async function createTask(input: { title: unknown; due: unknown; propertySlug?: unknown; forRole?: unknown; notes?: unknown }): Promise<string> {
  const title = clean(input.title, 160);
  if (!title) throw new UserError("Say what to remember.");
  const due = isDate(input.due) ? input.due : today();
  const propertySlug = clean(input.propertySlug, 60);
  if (propertySlug && !PROPERTY_DATA[propertySlug]) throw new UserError("Unknown property.");
  const forRole = (TASK_ROLES as readonly string[]).includes(String(input.forRole)) ? (String(input.forRole) as Task["forRole"]) : "anyone";
  const user = await currentUser();
  const task: Omit<Task, "id"> = { title, due, propertySlug, forRole, notes: clean(input.notes, 500), done: false, createdBy: user?.name ?? "Owner", createdAt: now() };
  const ref = await db().collection(COL.tasks).add(task);
  await logActivity("task", "Reminder added", `${title} · due ${due}${propertySlug ? " · " + propertyName(propertySlug) : ""}`);
  return ref.id;
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
  const ref = db().collection(COL.tasks).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new UserError("This reminder no longer exists.");
  const user = await currentUser();
  await ref.update(done ? { done: true, doneAt: now(), doneBy: user?.name ?? "" } : { done: false, doneAt: "", doneBy: "" });
  await logActivity("task", done ? "Reminder done" : "Reminder opened again", String(snap.data()?.title ?? ""));
}

export async function deleteTask(id: string): Promise<string | void> {
  const snap = await db().collection(COL.tasks).doc(id).get();
  if (!snap.exists) return;
  const label = String(snap.data()?.title ?? "Reminder");
  const trashId = await moveToTrash(COL.tasks, id, "Reminder", label);
  await logActivity("task", "Reminder moved to trash", label);
  return trashId;
}

/* ------------------------------------------------------------------ supplies */

export const STANDARD_SUPPLIES: { name: string; unit: string; min: number }[] = [
  { name: "Toilet paper", unit: "rolls", min: 6 },
  { name: "Hand wash", unit: "bottles", min: 2 },
  { name: "Shampoo sachets", unit: "pcs", min: 10 },
  { name: "Soap bars", unit: "pcs", min: 6 },
  { name: "Bath towels", unit: "pcs", min: 4 },
  { name: "Bedsheet sets", unit: "sets", min: 3 },
  { name: "Drinking water", unit: "bottles", min: 6 },
  { name: "Tea and coffee sachets", unit: "pcs", min: 10 },
  { name: "Garbage bags", unit: "pcs", min: 10 },
  { name: "Floor cleaner", unit: "bottles", min: 1 },
  { name: "LPG cylinder (spare)", unit: "pcs", min: 1 },
];

export async function listSupplies(): Promise<Supply[]> {
  return rows<Supply>(await db().collection(COL.supplies).get()).sort((a, b) => a.propertySlug.localeCompare(b.propertySlug) || a.name.localeCompare(b.name));
}

export function isLow(s: Supply): boolean {
  return s.quantity <= s.minQuantity;
}

function supplyProperty(v: unknown): string {
  const slug = clean(v, 60) || "general";
  if (slug !== "general" && !PROPERTY_DATA[slug]) throw new UserError("Choose a property.");
  return slug;
}

export async function createSupply(input: { propertySlug: unknown; name: unknown; unit?: unknown; quantity?: unknown; minQuantity?: unknown }): Promise<string> {
  const propertySlug = supplyProperty(input.propertySlug);
  const name = clean(input.name, 80);
  if (!name) throw new UserError("Enter the item name.");
  const user = await currentUser();
  const ref = await db().collection(COL.supplies).add({
    propertySlug,
    name,
    unit: clean(input.unit, 20) || "pcs",
    quantity: Math.max(0, Math.round(toNumber(input.quantity))),
    minQuantity: Math.max(0, Math.round(toNumber(input.minQuantity))),
    updatedAt: now(),
    updatedBy: user?.name ?? "",
  });
  await logActivity("supply", "Supply item added", `${name} · ${propertySlug === "general" ? "Store room" : propertyName(propertySlug)}`);
  return ref.id;
}

export async function addStandardSupplies(propertySlugInput: unknown): Promise<number> {
  const propertySlug = supplyProperty(propertySlugInput);
  const existing = new Set((await listSupplies()).filter((s) => s.propertySlug === propertySlug).map((s) => s.name.toLowerCase()));
  const user = await currentUser();
  const batch = db().batch();
  let n = 0;
  for (const it of STANDARD_SUPPLIES) {
    if (existing.has(it.name.toLowerCase())) continue;
    batch.set(db().collection(COL.supplies).doc(), { propertySlug, name: it.name, unit: it.unit, quantity: 0, minQuantity: it.min, updatedAt: now(), updatedBy: user?.name ?? "" });
    n++;
  }
  await batch.commit();
  if (n) await logActivity("supply", "Standard supply list added", `${n} items · ${propertySlug === "general" ? "Store room" : propertyName(propertySlug)}`);
  return n;
}

/** Change the count (delta) or set the fields directly. */
export async function updateSupply(id: string, input: { delta?: unknown; quantity?: unknown; minQuantity?: unknown; name?: unknown; unit?: unknown }): Promise<void> {
  const ref = db().collection(COL.supplies).doc(id);
  const user = await currentUser();
  const low: { item?: Supply } = {};
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new UserError("This item no longer exists.");
    const s = snap.data() as Supply;
    const patch: Partial<Supply> = { updatedAt: now(), updatedBy: user?.name ?? "" };
    if (input.delta !== undefined) patch.quantity = Math.max(0, s.quantity + Math.round(toNumber(input.delta)));
    if (input.quantity !== undefined) patch.quantity = Math.max(0, Math.round(toNumber(input.quantity)));
    if (input.minQuantity !== undefined) patch.minQuantity = Math.max(0, Math.round(toNumber(input.minQuantity)));
    if (input.name !== undefined) {
      const name = clean(input.name, 80);
      if (!name) throw new UserError("Enter the item name.");
      patch.name = name;
    }
    if (input.unit !== undefined) patch.unit = clean(input.unit, 20) || "pcs";
    tx.update(ref, patch);
    const after = { ...s, ...patch };
    if (isLow(after) && !isLow(s)) low.item = after;
  });
  // Single taps are not logged (too noisy); the moment an item runs low is.
  if (low.item) await logActivity("supply", "Running low", `${low.item.name} · ${low.item.quantity} ${low.item.unit} left · ${propertyName(low.item.propertySlug)}`);
}

export async function deleteSupply(id: string): Promise<string | void> {
  const snap = await db().collection(COL.supplies).doc(id).get();
  if (!snap.exists) return;
  const label = String(snap.data()?.name ?? "Supply item");
  const trashId = await moveToTrash(COL.supplies, id, "Supply item", label);
  await logActivity("supply", "Supply item moved to trash", label);
  return trashId;
}

/* ------------------------------------------------------------------ drag and drop on the calendar */

/** Move a booking to other dates and/or another property, keeping everything else (price included). */
export async function moveBooking(id: string, input: { propertySlug: unknown; checkIn: unknown; checkOut: unknown }): Promise<void> {
  const b = await getBooking(id);
  if (!b) throw new UserError("Booking not found.");
  if (b.status === "cancelled" || b.status === "checked_out") throw new UserError("Cancelled or finished stays can't be moved.");
  const property = await getProperty(clean(input.propertySlug, 60));
  if (!property) throw new UserError("Choose a property.");
  if (!isDate(input.checkIn) || !isDate(input.checkOut) || input.checkOut <= input.checkIn) throw new UserError("Check-out must be after check-in.");
  const checkIn = input.checkIn;
  const checkOut = input.checkOut;
  if (b.status === "checked_in" && (checkIn !== b.checkIn || property.slug !== b.propertySlug)) throw new UserError("The guest is already checked in: you can only change the check-out date.");
  const nights = nightsBetween(checkIn, checkOut);
  if (nights > 90) throw new UserError("Stays longer than 90 nights can't be booked here.");
  const ref = db().collection(COL.bookings).doc(id);
  await db().runTransaction(async (tx) => {
    const cal = await readPropertyCalendar(property.slug, tx);
    const clash = conflictMessage(cal, checkIn, checkOut, { bookingId: id });
    if (clash) throw new UserError(clash);
    tx.update(ref, { propertySlug: property.slug, checkIn, checkOut, nights, updatedAt: now() });
  });
  const moved = property.slug !== b.propertySlug ? ` · moved from ${propertyName(b.propertySlug)}` : "";
  await logActivity("booking", "Booking dates changed", `${b.guestName} · ${property.name} · ${checkIn} to ${checkOut}${moved}`);
}

/* ------------------------------------------------------------------ guest self check-in link */

/** The secret part of a booking's check-in link (made on first use). */
export async function checkinToken(id: string): Promise<string> {
  const b = await getBooking(id);
  if (!b) throw new UserError("Booking not found.");
  if (b.status === "cancelled" || b.status === "checked_out") throw new UserError("This stay is cancelled or over.");
  if (b.checkinToken) return b.checkinToken;
  const token = randomBytes(18).toString("base64url");
  await db().collection(COL.bookings).doc(id).update({ checkinToken: token });
  await logActivity("booking", "Check-in link made", `${b.guestName} · ${propertyName(b.propertySlug)}`);
  return token;
}

export async function findByCheckinToken(token: string): Promise<Booking | undefined> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return undefined;
  const snap = await db().collection(COL.bookings).where("checkinToken", "==", token).limit(1).get();
  const d = snap.docs[0];
  return d ? ({ id: d.id, ...d.data() } as Booking) : undefined;
}

/** Is the guest's link still usable? Until the day they leave, and not for cancelled stays. */
export function checkinLinkOpen(b: Booking): boolean {
  return b.status !== "cancelled" && b.status !== "checked_out" && b.checkOut >= today();
}

export async function submitGuestCheckin(token: string, input: Record<string, unknown>): Promise<void> {
  const b = await findByCheckinToken(token);
  if (!b || !checkinLinkOpen(b)) throw new UserError("This check-in link has expired. Please contact your host.");
  const info = cleanCheckin(input, b.checkinInfo);
  if (!info.idNumber) throw new UserError("Please enter your ID number.");
  if (!info.address) throw new UserError("Please enter your home address.");
  if (isForeign(info) && !info.passportNumber) throw new UserError("Please enter your passport number.");
  info.submittedByGuest = true;
  info.submittedAt = now();
  const guests = Math.min(50, Math.max(1, Math.floor(toNumber(input.guests) || b.guests)));
  await db().collection(COL.bookings).doc(b.id).update({ checkinInfo: info, guests, updatedAt: now() });
  await logActivity("booking", "Guest sent check-in details", `${b.guestName} · ${propertyName(b.propertySlug)}${isForeign(info) ? " · foreign guest" : ""}`, "Guest");
}

/* ------------------------------------------------------------------ Razorpay payment links */

export async function addPaymentLink(bookingId: string, link: PaymentLink): Promise<void> {
  const ref = db().collection(COL.bookings).doc(bookingId);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new UserError("Booking not found.");
    const b = snap.data() as Booking;
    tx.update(ref, { paymentLinks: [...(b.paymentLinks ?? []), link], updatedAt: now() });
  });
  const b = await getBooking(bookingId);
  await logActivity("message", "Payment link made", `₹${link.amount.toLocaleString("en-IN")} · ${b?.guestName ?? ""} · ${link.url}`);
}

/** Store a link's latest status; when it is paid, add the payment to the booking once. */
export async function syncPaymentLink(bookingId: string, linkId: string, status: string, amountPaidPaise: number): Promise<"paid" | "unchanged" | "updated"> {
  const ref = db().collection(COL.bookings).doc(bookingId);
  let record = 0;
  let result: "paid" | "unchanged" | "updated" = "unchanged";
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new UserError("Booking not found.");
    const b = { id: bookingId, ...snap.data() } as Booking;
    const links = [...(b.paymentLinks ?? [])];
    const i = links.findIndex((l) => l.id === linkId);
    if (i < 0) throw new UserError("This payment link is not on the booking.");
    const l = { ...links[i], status };
    if (status === "paid" && !l.recorded) {
      record = Math.round(amountPaidPaise / 100) || l.amount;
      l.recorded = true;
      const list = ledgerOf(b);
      list.push({ id: newId(), date: today(), amount: record, kind: "payment", method: "Razorpay", note: `Payment link ${linkId}`, at: now() });
      const tt = totalsOf(list);
      links[i] = l;
      tx.update(ref, { paymentLinks: links, payments: list, amountPaid: tt.amountPaid, depositHeld: tt.depositHeld, updatedAt: now() });
      result = "paid";
    } else if (l.status !== links[i].status) {
      links[i] = l;
      tx.update(ref, { paymentLinks: links, updatedAt: now() });
      result = "updated";
    }
  });
  if (record) {
    const b = await getBooking(bookingId);
    await logActivity("booking", "Payment received online", `₹${record.toLocaleString("en-IN")} · ${b?.guestName ?? ""} · Razorpay`, "Razorpay");
  }
  return result;
}
