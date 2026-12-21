import { overlaps } from "./dates";
import { isForeign } from "./checkin";
import type { Booking } from "./types";

/** Guests who actually stayed (checked in or out) during [from, to). */
export function registerStays(bookings: Booking[], from: string, to: string): Booking[] {
  return bookings
    .filter((b) => (b.status === "checked_in" || b.status === "checked_out") && overlaps(b.checkIn, b.checkOut, from, to))
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.guestName.localeCompare(b.guestName));
}

export const REGISTER_HEADER = [
  "No.", "Guest", "Nationality", "Phone", "Address", "ID type", "ID number", "Guests", "Arrival", "Arrival time", "Departure",
  "Coming from", "Going to", "Purpose", "Vehicle", "Property", "Passport", "Visa", "Form C ref",
];

export function registerRow(b: Booking, i: number, propertyName: (slug: string) => string): (string | number)[] {
  const c = b.checkinInfo;
  const foreign = isForeign(c);
  return [
    i + 1, b.guestName, c?.nationality || "Indian", b.phone, c?.address ?? "", c?.idType ?? "", c?.idNumber ?? "", b.guests, b.checkIn, c?.arrivalTime ?? "", b.checkOut,
    c?.comingFrom ?? "", c?.goingTo ?? "", c?.purpose ?? "", c?.vehicle ?? "", propertyName(b.propertySlug),
    foreign ? [c?.passportNumber, c?.passportExpiry && `valid to ${c.passportExpiry}`].filter(Boolean).join(" ") : "",
    foreign ? [c?.visaType, c?.visaNumber, c?.visaExpiry && `valid to ${c.visaExpiry}`].filter(Boolean).join(" ") : "",
    foreign ? c?.formCRef || "NOT FILED" : "",
  ];
}

/** Form C fields in the order the FRRO form asks for them. */
export function formCFields(b: Booking, propertyName: (slug: string) => string): [string, string][] {
  const c = b.checkinInfo;
  const parts = b.guestName.trim().split(/\s+/);
  return [
    ["Surname", parts.length > 1 ? parts[parts.length - 1] : ""],
    ["Given name", parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0] ?? ""],
    ["Gender", c?.gender ?? ""],
    ["Date of birth", c?.dob ?? ""],
    ["Nationality", c?.nationality ?? ""],
    ["Passport number", c?.passportNumber ?? ""],
    ["Passport place and date of issue", c?.passportIssued ?? ""],
    ["Passport valid until", c?.passportExpiry ?? ""],
    ["Visa number", c?.visaNumber ?? ""],
    ["Visa type", c?.visaType ?? ""],
    ["Visa valid until", c?.visaExpiry ?? ""],
    ["Address in home country", c?.address ?? ""],
    ["Arrived in India on", c?.arrivedIndia ?? ""],
    ["Arrived from (city)", c?.comingFrom ?? ""],
    ["Arrival at hotel", `${b.checkIn}${c?.arrivalTime ? " " + c.arrivalTime : ""}`],
    ["Intended stay until", b.checkOut],
    ["Next destination", c?.goingTo ?? ""],
    ["Purpose of visit", c?.purpose ?? ""],
    ["Phone in India", b.phone],
    ["Property", propertyName(b.propertySlug)],
  ];
}
