import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Instagram, Mail, MessageCircle } from "lucide-react";
import { CONTACT_EMAIL, DEFAULT_WHATSAPP_TEXT, INSTAGRAM_URL, displayPhone, whatsappLink } from "./contact";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-charcoal text-white">
      <section className="px-6 py-20 text-center md:py-28">
        <h2 className="mx-auto max-w-[16ch] font-serif text-4xl font-semibold md:max-w-none md:text-5xl">Partner With AeraLiving</h2>
        <p className="mx-auto mt-5 max-w-2xl leading-relaxed text-neutral-300">
          Join our profit-sharing program and earn passive income while we design, list and manage your property with care.
        </p>
        <Link
          href="/interior-design#start-project"
          className="mt-9 inline-flex items-center gap-3 rounded-full bg-white px-8 py-4 font-medium text-black transition hover:scale-[1.03]"
        >
          Learn More <ArrowRight size={16} aria-hidden />
        </Link>
      </section>

      <div className="border-t border-white/10 py-14">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <Image src="/brand/aeraliving-logo.jpeg" alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15" />
              <span className="font-serif text-2xl font-semibold">AeraLiving</span>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-neutral-400">
              Curated, thoughtfully designed stays in Dehradun, made for slow mornings and unforgettable experiences.
            </p>
          </div>

          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300">Explore</p>
            <ul className="space-y-3 text-sm text-neutral-400">
              <li><Link className="hover:text-white" href="/about">About</Link></li>
              <li><Link className="hover:text-white" href="/locations">Our Locations</Link></li>
              <li><Link className="hover:text-white" href="/interior-design">Interior Design</Link></li>
              <li><Link className="hover:text-white" href="/reviews">Guest Reviews</Link></li>
            </ul>
          </div>

          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300">Support</p>
            <ul className="space-y-3 text-sm text-neutral-400">
              <li><Link className="hover:text-white" href="/faq">FAQ</Link></li>
              <li><Link className="hover:text-white" href="/terms">Terms, Privacy &amp; House Rules</Link></li>
              <li><Link className="hover:text-white" href="/interior-design#start-project">Partner With Us</Link></li>
            </ul>
          </div>

          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300">Connect</p>
            <ul className="space-y-3 text-sm text-neutral-400">
              <li>
                <a className="inline-flex items-center gap-2 break-all hover:text-white" href={`mailto:${CONTACT_EMAIL}`}>
                  <Mail size={16} aria-hidden className="shrink-0" /> {CONTACT_EMAIL}
                </a>
              </li>
              <li>
                <a className="inline-flex items-center gap-2 hover:text-white" href={whatsappLink(DEFAULT_WHATSAPP_TEXT)} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} aria-hidden className="shrink-0" /> WhatsApp {displayPhone()}
                </a>
              </li>
              <li>
                <a className="inline-flex items-center gap-2 hover:text-white" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
                  <Instagram size={16} aria-hidden className="shrink-0" /> @aeraliving.in
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-14 flex max-w-7xl flex-col items-center justify-between gap-3 px-6 text-xs text-neutral-500 sm:flex-row">
          <p>© {year} Aera Living LLP. All rights reserved.</p>
          <Link href="/su/login" className="text-neutral-600 hover:text-neutral-400">Owner login</Link>
        </div>
      </div>
    </footer>
  );
}
