import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, displayPhone } from "@/components/site/contact";

export const metadata: Metadata = {
  title: "Terms, Privacy & House Rules",
  description: "Booking terms, cancellation policy, house rules and privacy policy for stays with Aera Living LLP.",
};

type Block = { id: string; title: string; paras?: string[]; items?: string[]; after?: string[] };

const SECTIONS: Block[] = [
  {
    id: "introduction",
    title: "1. About these terms",
    paras: [
      'These terms apply to stays booked directly with Aera Living LLP ("AeraLiving", "we", "us") through this website, WhatsApp, phone or Instagram. Stays booked through Airbnb, MakeMyTrip, Goibibo or other platforms are also governed by that platform\u2019s own terms and policies.',
      "By sending a booking request or staying at one of our properties you agree to these terms and the house rules below.",
    ],
  },
  {
    id: "booking",
    title: "2. Booking requests and payment",
    items: [
      "A booking request sent from this website is not a confirmed booking. We will call or message you to confirm availability and the final price.",
      "Prices shown are per night for the whole property unless stated otherwise. Rates can change with season, number of guests and length of stay; the price we confirm with you is the one that applies.",
      "A 50% advance payment confirms your booking. The remaining balance is paid before or at check-in.",
      "We will share payment details only through our official WhatsApp number or email. Please never pay anyone who contacts you from another number claiming to be AeraLiving.",
      "The number of guests staying must match the booking. Additional guests need our approval and may be charged extra.",
    ],
  },
  {
    id: "cancellation",
    title: "3. Cancellation and refunds",
    items: [
      "Cancelled more than 7 days before check-in: full refund of the advance.",
      "Cancelled 3 to 7 days before check-in: 50% refund of the advance.",
      "Cancelled less than 3 days before check-in, or no-show: no refund.",
      "Refunds for direct bookings are made to the original payment method, usually within 7 working days. Refund timelines for platform bookings depend on that platform.",
      "If we must cancel a confirmed stay for reasons beyond our control, we will offer you alternative dates, a similar property or a full refund.",
    ],
  },
  {
    id: "check-in",
    title: "4. Check-in and check-out",
    items: [
      "Check-in is from 11:00 AM and check-out is by 11:00 AM.",
      "Early check-in or late check-out may be possible on request, subject to availability, and may be charged.",
      "As required by Indian law, every adult guest must show a valid government-issued photo ID (such as Aadhaar, passport or driving licence) at check-in. We may refuse check-in if valid ID is not provided.",
      "Guests must be 18 or older to book. Minors must be accompanied by a parent or guardian.",
    ],
  },
  {
    id: "house-rules",
    title: "5. House rules",
    items: [
      "Pets are not allowed.",
      "Smoking is permitted; please use the ashtrays provided and never smoke in bed.",
      "Please respect neighbours: no loud music late at night, and no parties or events without our written permission.",
      "Visitors who are not part of the booking are allowed only with our prior approval.",
      "Please treat the home with care, switch off lights, AC and heaters when you go out, and lock the doors.",
      "Housekeeping is available on request, and our support team is available 24/7 during your stay.",
    ],
  },
  {
    id: "damage",
    title: "6. Damage and responsibility",
    paras: [
      "Guests are responsible for any damage, loss or excessive cleaning caused during their stay beyond normal wear and tear. We will share photos and the repair or replacement cost, which may be deducted from any security amount or charged separately.",
      "Please tell us about any breakage or problem as soon as it happens so we can fix it quickly.",
    ],
  },
  {
    id: "liability",
    title: "7. Liability",
    paras: [
      "We take reasonable care to keep our properties safe and well maintained. Guests use the property and its facilities at their own risk and are responsible for their own belongings. To the extent allowed by law, our liability for any stay is limited to the amount paid for that stay.",
      "We are not responsible for interruptions outside our control, such as power or internet outages from the provider, weather, road closures or government restrictions, but we will always do our best to help.",
    ],
  },
  {
    id: "privacy",
    title: "8. Privacy",
    paras: ["We collect only the information needed to look after your booking and to meet legal requirements:"],
    items: [
      "Contact details: name, phone number and email address.",
      "Stay details: dates, number of guests and any preferences you share.",
      "Identity documents, as required for guest verification under Indian law.",
      "Payment confirmations. We never store card numbers or CVV details.",
      "Basic technical data when you visit this website, such as browser and device type.",
    ],
    after: [
      "We use this information to confirm and manage bookings, communicate with you before, during and after your stay, comply with the law and improve our service. We do not sell or rent your data. We share it only with booking platforms when you book through them, with our caretakers and staff strictly for running your stay, and with authorities where the law requires.",
      "We keep personal data only as long as needed for these purposes and for legal, tax and regulatory requirements. You can ask us to access, correct or delete your data (subject to legal obligations) by writing to us at the address below.",
      "By contacting us on WhatsApp, phone or Instagram you agree to receive messages about your enquiry or booking. We do not send promotional messages without your consent.",
    ],
  },
  {
    id: "changes",
    title: "9. Changes to these terms",
    paras: ["We may update these terms from time to time. The version on this page at the time you book applies to your stay."],
  },
];

export default function TermsPage() {
  return (
    <section className="py-14 md:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <p className="text-xs font-medium uppercase tracking-[0.3em] text-sage">Aera Living LLP</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold text-brand-ink md:text-5xl">Terms, Privacy &amp; House Rules</h1>
        <p className="mt-3 text-sm text-gray-500">Last updated: 18 December 2026</p>

        <nav aria-label="On this page" className="mt-8 rounded-2xl border border-black/5 bg-white p-5">
          <p className="text-sm font-medium text-brand-ink">On this page</p>
          <ul className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-brand-dark hover:underline">{s.title}</a>
              </li>
            ))}
            <li><a href="#contact" className="text-brand-dark hover:underline">10. Contact</a></li>
          </ul>
        </nav>

        <div className="mt-10 space-y-10 leading-relaxed text-gray-700">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="font-serif text-3xl font-semibold text-brand-ink">{s.title}</h2>
              {s.paras?.map((p) => (
                <p key={p} className="mt-3">{p}</p>
              ))}
              {s.items && (
                <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-sage">
                  {s.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              )}
              {s.after?.map((p) => (
                <p key={p} className="mt-3">{p}</p>
              ))}
            </section>
          ))}

          <section id="contact" className="scroll-mt-24">
            <h2 className="font-serif text-3xl font-semibold text-brand-ink">10. Contact</h2>
            <address className="mt-3 not-italic">
              Aera Living LLP
              <br />
              House no. 137, 3rd Floor, Flat no. 7
              <br />
              Power &amp; Banking Society, Dehradun, Uttarakhand 248007
              <br />
              Email: <a className="text-brand-dark underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              <br />
              Phone / WhatsApp: {displayPhone()}
            </address>
            <p className="mt-3">We respond to questions and grievances within a reasonable time, and usually within 48 hours.</p>
            <p className="mt-6 text-sm">
              See also our <Link href="/faq" className="text-brand-dark underline">FAQ</Link>.
            </p>
          </section>
        </div>
      </div>
    </section>
  );
}
