import { clean } from "./format";
import type { Booking, CheckinInfo } from "./types";

/** Text fields of the check-in / guest register form, with their length limits. */
export const CHECKIN_FIELDS: Record<Exclude<keyof CheckinInfo, "submittedByGuest" | "formCFiledAt">, number> = {
  idType: 40,
  idNumber: 40,
  arrivalTime: 10,
  address: 300,
  vehicle: 30,
  notes: 500,
  nationality: 60,
  dob: 10,
  gender: 20,
  comingFrom: 120,
  goingTo: 120,
  purpose: 80,
  passportNumber: 30,
  passportIssued: 120,
  passportExpiry: 10,
  visaNumber: 40,
  visaType: 40,
  visaExpiry: 10,
  arrivedIndia: 10,
  formCRef: 60,
  submittedAt: 40,
};

/** Clean what a form sent, keeping earlier values for fields it did not send. */
export function cleanCheckin(input: Partial<Record<string, unknown>>, prev?: CheckinInfo): CheckinInfo {
  const out = { ...(prev ?? {}) } as Record<string, unknown>;
  for (const [k, max] of Object.entries(CHECKIN_FIELDS)) {
    if (input[k] !== undefined) out[k] = clean(input[k], max);
  }
  for (const k of ["idType", "idNumber", "arrivalTime", "address", "vehicle", "notes"]) out[k] = (out[k] as string) ?? "";
  return out as unknown as CheckinInfo;
}

export function isForeign(info?: Partial<CheckinInfo> | null): boolean {
  const n = (info?.nationality ?? "").trim().toLowerCase();
  return Boolean(n) && n !== "indian" && n !== "india";
}

/** Form C must reach the FRRO within 24 hours of a foreign guest's arrival. */
export function formCPending(b: Booking): boolean {
  return (b.status === "checked_in" || b.status === "checked_out" || b.status === "confirmed") && isForeign(b.checkinInfo) && !b.checkinInfo?.formCRef;
}

export function maskId(n: string | undefined): string {
  const v = (n ?? "").replace(/\s/g, "");
  return v.length > 4 ? `••${v.slice(-4)}` : v;
}
