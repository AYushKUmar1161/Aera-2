"use client";

import { isForeign } from "@/lib/checkin";
import { ID_TYPES } from "@/lib/types";

export type CheckinForm = Record<string, string>;

export const EMPTY_CHECKIN: CheckinForm = {
  idType: "Aadhaar", idNumber: "", nationality: "Indian", arrivalTime: "", guests: "1", dob: "", gender: "", address: "",
  comingFrom: "", goingTo: "", purpose: "Tourism", vehicle: "", notes: "",
  passportNumber: "", passportIssued: "", passportExpiry: "", visaNumber: "", visaType: "", visaExpiry: "", arrivedIndia: "",
};

const COUNTRIES = ["Indian", "Nepali", "Bhutanese", "American", "British", "Canadian", "Australian", "German", "French", "Russian", "Israeli", "Japanese", "Chinese", "Other"];

function F({ id, label, children, wide = false }: { id: string; label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label className="label" htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

/** Check-in and guest-register fields. Shown in the dashboard and on the guest's own check-in page. */
export function CheckinFields({ value, onChange, forGuest = false }: { value: CheckinForm; onChange: (v: CheckinForm) => void; forGuest?: boolean }) {
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange({ ...value, [k]: e.target.value });
  const foreign = isForeign({ nationality: value.nationality });
  const inp = (k: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input id={`ci-${k}`} className="field" value={value[k] ?? ""} onChange={set(k)} autoComplete="off" {...extra} />
  );
  return (
    <>
      <F id="ci-nationality" label="Nationality">
        <input id="ci-nationality" className="field" list="ci-countries" value={value.nationality ?? ""} onChange={set("nationality")} maxLength={60} />
        <datalist id="ci-countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
      </F>
      <F id="ci-idType" label="Photo ID">
        <select id="ci-idType" className="field" value={value.idType} onChange={set("idType")}>
          {ID_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </F>
      <F id="ci-idNumber" label="ID number">{inp("idNumber", { maxLength: 40, required: forGuest })}</F>
      <F id="ci-arrivalTime" label="Arrival time">{inp("arrivalTime", { type: "time" })}</F>
      <F id="ci-guests" label="Number of guests">{inp("guests", { type: "number", min: 1, max: 50 })}</F>
      <F id="ci-dob" label="Date of birth (optional)">{inp("dob", { type: "date" })}</F>
      <F id="ci-gender" label="Gender (optional)">
        <select id="ci-gender" className="field" value={value.gender ?? ""} onChange={set("gender")}>
          <option value="">—</option>
          <option>Female</option>
          <option>Male</option>
          <option>Other</option>
        </select>
      </F>
      <F id="ci-purpose" label="Purpose of visit">{inp("purpose", { maxLength: 80, placeholder: "Tourism, work…" })}</F>
      <F id="ci-address" label="Home address" wide>{inp("address", { maxLength: 300, required: forGuest })}</F>
      <F id="ci-comingFrom" label="Coming from (city)">{inp("comingFrom", { maxLength: 120 })}</F>
      <F id="ci-goingTo" label="Going next to (city)">{inp("goingTo", { maxLength: 120 })}</F>
      <F id="ci-vehicle" label="Vehicle number (optional)">{inp("vehicle", { maxLength: 30, placeholder: "UK07 AB 1234" })}</F>
      {!forGuest && <F id="ci-notes" label="Notes (optional)">{inp("notes", { maxLength: 500, placeholder: "Early check-in, extra mattress…" })}</F>}
      {foreign && (
        <fieldset className="grid gap-3 rounded-2xl border border-stone-200 p-3 sm:col-span-2 sm:grid-cols-2">
          <legend className="px-1 text-xs font-semibold text-clay">Passport and visa (needed for Form C)</legend>
          <F id="ci-passportNumber" label="Passport number">{inp("passportNumber", { maxLength: 30, required: forGuest })}</F>
          <F id="ci-passportIssued" label="Passport issued at, on">{inp("passportIssued", { maxLength: 120, placeholder: "London, 12 Mar 2022" })}</F>
          <F id="ci-passportExpiry" label="Passport valid until">{inp("passportExpiry", { type: "date" })}</F>
          <F id="ci-visaNumber" label="Visa number">{inp("visaNumber", { maxLength: 40 })}</F>
          <F id="ci-visaType" label="Visa type">{inp("visaType", { maxLength: 40, placeholder: "e-Tourist" })}</F>
          <F id="ci-visaExpiry" label="Visa valid until">{inp("visaExpiry", { type: "date" })}</F>
          <F id="ci-arrivedIndia" label="Date of arrival in India">{inp("arrivedIndia", { type: "date" })}</F>
        </fieldset>
      )}
    </>
  );
}
