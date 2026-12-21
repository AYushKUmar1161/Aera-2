import type { Metadata } from "next";
import { FAQS } from "@/content/siteContent";
import FaqList from "@/components/site/FaqList";
import SectionHeading from "@/components/site/SectionHeading";
import { CONTACT_EMAIL, whatsappLink } from "@/components/site/contact";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about AeraLiving stays: check-in times, payment, cancellation, house rules and partnering with us.",
};

export default function FaqPage() {
  return (
    <section className="py-14 md:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionHeading as="h1" eyebrow="Help centre" title="Frequently Asked Questions" intro="Everything you need to know before your stay. Can't find it? Just ask us." />
        <div className="mt-10">
          <FaqList faqs={FAQS} />
        </div>
        <div className="mt-12 rounded-2xl bg-brand-soft p-6 text-center sm:p-8">
          <h2 className="font-serif text-3xl font-semibold text-brand-ink">Still have a question?</h2>
          <p className="mt-2 text-gray-600">Our team replies quickly on WhatsApp and by email.</p>
          <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <a
              href={whatsappLink("Hi AeraLiving, I have a question about a stay.")}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#25D366] px-6 py-3 font-medium text-white hover:brightness-95"
            >
              Ask on WhatsApp
            </a>
            <a href={`mailto:${CONTACT_EMAIL}`} className="rounded-full border border-brand/30 bg-white px-6 py-3 font-medium text-brand-dark hover:bg-white/70">
              Email us
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
