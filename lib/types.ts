export type BookingStatus = "tentative" | "confirmed" | "checked_in" | "checked_out" | "cancelled";

export const BOOKING_STATUSES: { key: BookingStatus; label: string }[] = [
  { key: "tentative", label: "Tentative" },
  { key: "confirmed", label: "Confirmed" },
  { key: "checked_in", label: "Checked-in" },
  { key: "checked_out", label: "Checked-out" },
  { key: "cancelled", label: "Cancelled" },
];

export const SOURCES = ["website", "direct", "whatsapp", "phone", "airbnb", "makemytrip", "goibibo", "booking.com", "other"] as const;
export type BookingSource = (typeof SOURCES)[number];

export const SOURCE_LABELS: Record<string, string> = {
  website: "Website",
  direct: "Direct",
  whatsapp: "WhatsApp",
  phone: "Phone",
  airbnb: "Airbnb",
  makemytrip: "MakeMyTrip",
  goibibo: "Goibibo",
  "booking.com": "Booking.com",
  other: "Other",
};

export interface Booking {
  id: string;
  propertySlug: string;
  guestName: string;
  phone: string;
  email: string;
  guests: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  amount: number;
  amountPaid: number;
  source: BookingSource;
  status: BookingStatus;
  notes: string;
  requestId?: string;
  payments?: Payment[];
  depositHeld?: number;
  checkinInfo?: CheckinInfo;
  checkinToken?: string; // secret part of the guest's own check-in link
  paymentLinks?: PaymentLink[];
  createdAt: string;
  updatedAt: string;
}

export type PaymentKind = "payment" | "refund" | "deposit" | "deposit_return";

export const PAYMENT_KINDS: { key: PaymentKind; label: string }[] = [
  { key: "payment", label: "Payment received" },
  { key: "refund", label: "Refund to guest" },
  { key: "deposit", label: "Security deposit taken" },
  { key: "deposit_return", label: "Security deposit returned" },
];

export interface Payment {
  id: string;
  date: string;
  amount: number;
  kind: PaymentKind;
  method: string;
  note: string;
  at: string;
}

export const ID_TYPES = ["Aadhaar", "Passport", "Driving licence", "Voter ID", "PAN", "Other"] as const;

export interface CheckinInfo {
  idType: string;
  idNumber: string;
  arrivalTime: string;
  address: string;
  vehicle: string;
  notes: string;
  // Guest register (police record) and Form C for foreign guests
  nationality?: string; // "Indian" or a country
  dob?: string;
  gender?: string;
  comingFrom?: string;
  goingTo?: string;
  purpose?: string;
  passportNumber?: string;
  passportIssued?: string; // place and date of issue
  passportExpiry?: string;
  visaNumber?: string;
  visaType?: string;
  visaExpiry?: string;
  arrivedIndia?: string; // date of arrival in India
  formCRef?: string; // Form C application number once filed
  formCFiledAt?: string;
  submittedByGuest?: boolean;
  submittedAt?: string;
}

/** Who a block came from: set by hand, or imported from another site's calendar. */
export const BLOCK_SOURCE_LABEL: Record<string, string> = { manual: "Blocked", airbnb: "Airbnb", booking: "Booking.com" };

export interface Block {
  id: string;
  propertySlug: string;
  start: string;
  end: string;
  reason: string;
  source: "manual" | "airbnb" | "booking";
  externalId?: string;
  createdAt: string;
}

export type RequestStatus = "new" | "accepted" | "declined";

export interface BookingRequest {
  id: string;
  propertySlug: string;
  name: string;
  phone: string;
  email: string;
  guests: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  quote: number;
  message: string;
  status: RequestStatus;
  bookingId?: string;
  createdAt: string;
  handledAt?: string;
}

export const EXPENSE_CATEGORIES = [
  "Cleaning",
  "Laundry",
  "Repairs & maintenance",
  "Electricity",
  "Water",
  "Internet",
  "Groceries & supplies",
  "Furniture & decor",
  "Staff salary",
  "Rent",
  "Platform fees",
  "Marketing",
  "Travel",
  "Other",
] as const;

export const PAYMENT_METHODS = ["UPI", "Cash", "Card", "Bank transfer", "Razorpay", "Other"] as const;

export interface Expense {
  id: string;
  date: string;
  amount: number;
  category: string;
  merchant: string;
  propertySlug: string; // "general" when not tied to one property
  paymentMethod: string;
  paidBy: string;
  notes: string;
  hasReceipt: boolean;
  receiptName?: string;
  createdAt: string;
}

export interface Receipt {
  name: string;
  type: string;
  dataUrl: string;
}

export interface Income {
  id: string;
  date: string;
  amount: number;
  description: string;
  propertySlug: string;
  createdAt: string;
}

export interface InvoiceItem {
  description: string;
  qty: number;
  rate: number;
}

export type InvoiceStatus = "draft" | "sent" | "paid";

export interface Invoice {
  id: string;
  number: string;
  bookingId?: string;
  billTo: { name: string; phone: string; email: string; address: string };
  items: InvoiceItem[];
  gstPercent: number;
  subtotal: number;
  tax: number;
  total: number;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  notes: string;
  createdAt: string;
}

export type ReviewStatus = "pending" | "approved" | "hidden";

export interface Review {
  id: string;
  name: string;
  rating: number;
  text: string;
  propertySlug: string;
  status: ReviewStatus;
  createdAt: string;
}

export type ActivityType = "booking" | "block" | "request" | "expense" | "income" | "invoice" | "review" | "settings" | "sync" | "login" | "guest" | "housekeeping" | "maintenance" | "trash" | "backup" | "staff" | "task" | "supply" | "register" | "message";

export interface Activity {
  id: string;
  type: ActivityType;
  action: string;
  detail: string;
  at: string;
  by?: string;
}

export interface BusinessSettings {
  name: string;
  legalName: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  defaultGst: number;
}

export interface Season {
  name: string;
  start: string; // first night
  end: string; // last night (inclusive)
  price: number;
}

export interface LongStayDiscount {
  minNights: number;
  percent: number;
}

/** Everything needed to price a stay. Plain data so it works in the browser too. */
export interface PriceRules {
  base: number;
  weekendPrice: number; // Friday and Saturday nights; 0 = same as base
  seasons: Season[];
  longStay: LongStayDiscount[];
}

export interface PropertySettings {
  pricePerNight?: number;
  weekendPrice?: number;
  seasons?: Season[];
  longStay?: LongStayDiscount[];
  active?: boolean;
  icalUrl?: string;
  bookingIcalUrl?: string;
  lastSyncAt?: string;
  lastSyncResult?: string;
}

export interface PropertyInfo {
  slug: string;
  name: string;
  city: string;
  bedrooms: number;
  guests: number;
  basePrice: number;
  pricePerNight: number;
  active: boolean;
  image: string;
  icalUrl: string;
  bookingIcalUrl: string;
  lastSyncAt?: string;
  lastSyncResult?: string;
  pricing: PriceRules;
}

export interface GuestProfile {
  key: string;
  name: string;
  phone: string;
  notes: string;
  blacklisted: boolean;
  reason: string;
  updatedAt: string;
}

export type HousekeepingStatus = "dirty" | "cleaning" | "clean" | "inspected";

export const HOUSEKEEPING_STATUSES: { key: HousekeepingStatus; label: string }[] = [
  { key: "dirty", label: "Needs cleaning" },
  { key: "cleaning", label: "Being cleaned" },
  { key: "clean", label: "Clean" },
  { key: "inspected", label: "Checked and ready" },
];

export interface HousekeepingEntry {
  id: string;
  propertySlug: string;
  date: string;
  status: HousekeepingStatus;
  note: string;
  updatedAt: string;
}

export type MaintenancePriority = "low" | "normal" | "urgent";
export type MaintenanceStatus = "open" | "fixed";

export interface MaintenanceTask {
  id: string;
  propertySlug: string;
  title: string;
  details: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  cost: number;
  createdAt: string;
  fixedAt?: string;
}

export interface TrashItem {
  id: string;
  collection: string;
  docId: string;
  label: string;
  kind: string;
  data: Record<string, unknown>;
  hasReceipt?: boolean;
  deletedAt: string;
}

export type TemplateKey = "confirmation" | "directions" | "reminder" | "payment" | "thanks";

export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  confirmation: "Booking confirmed",
  directions: "Directions and check-in",
  reminder: "Day-before reminder",
  payment: "Payment reminder",
  thanks: "Thank you and review",
};

export type MessageTemplates = Record<TemplateKey, string>;

/* ------------------------------------------------------------------ staff, tasks, supplies */

export type Role = "owner" | "manager" | "housekeeping";
export type StaffRole = Exclude<Role, "owner">;

export const ROLES: { key: StaffRole; label: string; hint: string }[] = [
  { key: "manager", label: "Manager", hint: "Calendar, requests, guests, payments on bookings, housekeeping and repairs. No money reports or settings." },
  { key: "housekeeping", label: "Housekeeping", hint: "Housekeeping, repairs, supplies and reminders only." },
];

export interface StaffMember {
  id: string;
  name: string;
  username: string;
  role: StaffRole;
  active: boolean;
  hash: string;
  salt: string;
  version: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface Task {
  id: string;
  title: string;
  due: string; // YYYY-MM-DD
  propertySlug: string; // "" when not tied to one
  forRole: Role | "anyone";
  notes: string;
  done: boolean;
  doneAt?: string;
  doneBy?: string;
  createdBy: string;
  createdAt: string;
}

export interface Supply {
  id: string;
  propertySlug: string; // "general" for the store room
  name: string;
  unit: string;
  quantity: number;
  minQuantity: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface PaymentLink {
  id: string; // Razorpay plink_…
  url: string;
  amount: number;
  status: string; // created, paid, cancelled, expired…
  createdAt: string;
  recorded?: boolean; // the payment was added to the booking
}
