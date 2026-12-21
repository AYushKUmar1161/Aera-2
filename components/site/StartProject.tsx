"use client";

import { useState } from "react";
import { Mail, MessageCircle } from "lucide-react";
import { CONTACT_EMAIL, displayPhone, mailtoLink, whatsappLink } from "./contact";

const TYPES = ["Full home design", "Single room makeover", "Styling & staging", "Design consultation", "Partner my property with AeraLiving"];

/** Builds a prefilled WhatsApp / email message. Nothing is sent to our server. */
export default function StartProject() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Dehradun");
  const [type, setType] = useState(TYPES[0]);
  const [details, setDetails] = useState("");

  const lines = [
    "Hi AeraLiving, I'd like to start a project.",
    name && `Name: ${name}`,
    phone && `Phone: ${phone}`,
    `Project: ${type}`,
    city && `Location: ${city}`,
    details && `Details: ${details}`,
  ].filter(Boolean) as string[];
  const message = lines.join("\n");

  return (
    <section id="start-project" className="scroll-mt-24 bg-cream py-20 md:py-28">
      <div className="mx-auto max-w-5xl px-6 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.3em] text-sage">Let&apos;s talk</p>
        <h2 className="mt-3 font-serif text-4xl font-semibold text-brand-ink md:text-5xl">Start Your Project</h2>
        <p className="mx-auto mt-4 max-w-2xl text-gray-600">
          Tell us about your space. We&apos;ll prepare a message you can send us on WhatsApp or by email, and we usually reply within a day.
        </p>
      </div>

      <div className="mx-auto mt-12 max-w-3xl px-4 sm:px-6">
        <form className="rounded-2xl border border-black/5 bg-white p-6 shadow-sm sm:p-10" onSubmit={(e) => e.preventDefault()}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="sp-name" className="label">Your name</label>
              <input id="sp-name" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div>
              <label htmlFor="sp-phone" className="label">Phone (optional)</label>
              <input id="sp-phone" className="field" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
            </div>
            <div>
              <label htmlFor="sp-type" className="label">Project type</label>
              <select id="sp-type" className="field" value={type} onChange={(e) => setType(e.target.value)}>
                {TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sp-city" className="label">Property location</label>
              <input id="sp-city" className="field" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sp-details" className="label">Tell us about your project</label>
              <textarea
                id="sp-details"
                rows={4}
                className="field resize-y"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Rooms, timeline, budget, the feel you're after…"
              />
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href={whatsappLink(message)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3.5 font-medium text-white hover:brightness-95"
            >
              <MessageCircle size={18} aria-hidden /> Send on WhatsApp
            </a>
            <a
              href={mailtoLink(`New project enquiry${name ? ` from ${name}` : ""}`, message)}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-ink px-6 py-3.5 font-medium text-white hover:bg-brand-dark"
            >
              <Mail size={18} aria-hidden /> Send by email
            </a>
          </div>
          <p className="mt-6 text-center text-sm text-gray-500">
            Or reach us directly at <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> · {displayPhone()}
          </p>
        </form>
      </div>
    </section>
  );
}
