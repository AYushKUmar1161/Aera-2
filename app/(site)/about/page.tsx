import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BedDouble, Handshake, Palette, ShieldCheck } from "lucide-react";
import { LOCATION_LISTINGS } from "@/content/siteContent";
import SectionHeading from "@/components/site/SectionHeading";
import { CONTACT_EMAIL, DEFAULT_WHATSAPP_TEXT, displayPhone, whatsappLink } from "@/components/site/contact";

export const metadata: Metadata = {
  title: "About",
  description: "AeraLiving designs and manages premium, Airbnb-style stays in Dehradun and partners with home owners.",
};

const PRINCIPLES = [
  { title: "Designed Stays", text: "Every home is shaped with a clear visual identity, comfortable layouts and the essentials guests expect for relaxed short stays.", icon: Palette },
  { title: "Guest-Ready Operations", text: "From listing presentation to guest support, our process is built around dependable hospitality and quick communication.", icon: BedDouble },
  { title: "Owner Partnerships", text: "We work with property owners to turn underused homes into professionally managed stays with shared upside.", icon: Handshake },
  { title: "Trusted Care", text: "Our team coordinates caretaking, housekeeping, safety basics and booking follow-ups, so every property is looked after.", icon: ShieldCheck },
];

const STEPS = [
  { n: "01", title: "Find", text: "We look for homes with character in calm, well-connected parts of Dehradun." },
  { n: "02", title: "Design", text: "Our interior team gives each home its own theme: retro, boho, modern or cosy." },
  { n: "03", title: "Host", text: "We list, price, clean and care for the home, and look after every guest." },
  { n: "04", title: "Share", text: "Owners earn from their property without the day-to-day work." },
];

export default function AboutPage() {
  return (
    <>
      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 pb-20 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:pb-28 lg:pt-24">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-sage">About AeraLiving</p>
          <h1 className="mt-5 max-w-3xl font-serif text-5xl font-semibold leading-tight text-brand-ink md:text-6xl">
            Curated homes for guests, thoughtful returns for owners.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-gray-600 md:text-lg">
            AeraLiving develops and manages premium Airbnb-style stays in Dehradun and the scenic neighbourhoods around it. We bring together interior design, hospitality operations and booking support to turn distinctive homes into memorable guest experiences.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/locations" className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-ink px-6 py-3 text-sm font-medium text-white hover:bg-brand-dark">
              Explore Stays <ArrowRight size={16} aria-hidden />
            </Link>
            <Link href="/interior-design#start-project" className="inline-flex items-center justify-center rounded-full border border-gray-300 px-6 py-3 text-sm font-medium text-brand-ink hover:bg-white">
              Partner With Us
            </Link>
          </div>
        </div>
        <div className="relative min-h-[360px] overflow-hidden rounded-2xl bg-gray-200 shadow-sm sm:min-h-[440px]">
          <Image src="/hero/retro-den-v2.jpg" alt="A living room designed by AeraLiving" fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-6 text-white">
            <p className="max-w-md text-sm leading-6 text-white/90">
              Spaces are selected, styled, photographed and managed for guests who want more than a standard stay.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-black/5 bg-white">
        <dl className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-black/5 px-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            [String(LOCATION_LISTINGS.length), "Premium properties"],
            ["50+", "Guest stays hosted"],
            ["Dehradun", "Home base"],
          ].map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse py-10 text-center">
              <dt className="mt-2 text-xs uppercase tracking-[0.25em] text-gray-500">{label}</dt>
              <dd className="font-serif text-4xl font-semibold text-brand-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20 md:py-24">
        <SectionHeading align="left" eyebrow="How we work" title="A hospitality layer for homes with character." />
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map(({ title, text, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-black/5 bg-white p-6">
              <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
                <Icon size={20} aria-hidden />
              </span>
              <h3 className="font-serif text-2xl font-semibold text-brand-ink">{title}</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading eyebrow="From house to home stay" title="Our Process" />
          <ol className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-2xl bg-cream p-6">
                <p className="font-serif text-3xl font-semibold text-sage">{s.n}</p>
                <h3 className="mt-2 font-serif text-2xl font-semibold text-brand-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-gray-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 py-20 text-center md:py-24">
        <h2 className="font-serif text-4xl font-semibold text-brand-ink">Say hello</h2>
        <p className="mx-auto mt-4 max-w-xl text-gray-600">Questions about a stay or partnering with us? We&apos;re a message away.</p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <a href={whatsappLink(DEFAULT_WHATSAPP_TEXT)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#25D366] px-6 py-3 font-medium text-white hover:brightness-95">
            WhatsApp {displayPhone()}
          </a>
          <a href={`mailto:${CONTACT_EMAIL}`} className="break-all rounded-full border border-gray-300 px-6 py-3 font-medium text-brand-ink hover:bg-white">
            {CONTACT_EMAIL}
          </a>
        </div>
      </section>
    </>
  );
}
