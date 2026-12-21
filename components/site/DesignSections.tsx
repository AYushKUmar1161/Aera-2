import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award, Check, Leaf, Palette, Sparkles, Gem, Ruler } from "lucide-react";
import SectionHeading from "./SectionHeading";

const SERVICES = [
  {
    title: "Full Interior Design",
    text: "Complete space transformation from concept to installation, including furniture selection, colour palettes and spatial planning.",
    icon: Palette,
  },
  {
    title: "Styling & Staging",
    text: "Professional staging for property listings or special occasions, maximising visual appeal, bookings and market value.",
    icon: Sparkles,
  },
  {
    title: "Consultation Services",
    text: "Expert design guidance for DIY projects, including mood boards, material selection and layout recommendations.",
    icon: Award,
  },
];

export function Services({ tone = "cream" }: { tone?: "cream" | "white" }) {
  return (
    <section className={`${tone === "white" ? "bg-white" : "bg-cream"} py-20 md:py-28`}>
      <div className="mx-auto max-w-7xl px-6">
        <SectionHeading eyebrow="What we do" title="Our Services" intro="From a single room to a full guest-ready home, we design spaces people remember." />
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
          {SERVICES.map(({ title, text, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-black/5 bg-white p-8 text-center shadow-sm">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
                <Icon size={22} aria-hidden />
              </span>
              <h3 className="mt-6 font-serif text-2xl font-semibold text-brand-ink">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-gray-600">{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const PHILOSOPHY = [
  { title: "Nature-Inspired", text: "Organic materials, neutral palettes and biophilic design principles create calming, restorative spaces.", icon: Leaf },
  { title: "Timeless Elegance", text: "We prioritise quality over trends, so your space stays beautiful for years to come.", icon: Gem },
  { title: "Functional Beauty", text: "Every design decision serves both aesthetic and practical purposes, making the most of your space.", icon: Ruler },
];

export function DesignPhilosophy() {
  return (
    <section className="bg-white py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <SectionHeading
          eyebrow="How we think"
          title="Our Design Philosophy"
          intro="Great design is timeless, sustainable and deeply personal. Every project begins with understanding your lifestyle, taste and the way you use your space."
        />
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
          {PHILOSOPHY.map(({ title, text, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-black/5 bg-cream p-8">
              <span className="mb-6 flex h-10 w-10 items-center justify-center rounded-full bg-sage/25 text-brand-dark">
                <Icon size={20} aria-hidden />
              </span>
              <h3 className="font-serif text-2xl font-semibold text-brand-ink">{title}</h3>
              <p className="mt-3 leading-relaxed text-gray-600">{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const TRANSFORMATIONS = [
  { n: 1, title: "Kitchen Transformation", text: "From cluttered to clean, with an efficient everyday flow." },
  { n: 2, title: "Living Room Redesign", text: "A warm, modern space for everyday living and hosting." },
  { n: 3, title: "Bedroom Refresh", text: "A calm retreat layered with soft textures." },
  { n: 4, title: "Bedroom Transformation", text: "A refreshed, restful room ready for guests." },
];

export function Transformations({ limit = 4, id = "transformations" }: { limit?: number; id?: string }) {
  return (
    <section id={id} className="scroll-mt-24 bg-cream py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <SectionHeading eyebrow="Before & after" title="Transformations" intro="See how we've turned ordinary rooms into calm, functional and photo-ready spaces." />
        <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-2">
          {TRANSFORMATIONS.slice(0, limit).map((t) => (
            <article key={t.n} className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
              <div className="grid grid-cols-2">
                <figure className="relative aspect-[4/5] sm:aspect-[4/3]">
                  <Image src={`/transformations/before-${t.n}.jpeg`} alt={`${t.title}: before`} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                  <figcaption className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-brand-ink">Before</figcaption>
                </figure>
                <figure className="relative aspect-[4/5] sm:aspect-[4/3]">
                  <Image src={`/transformations/after-${t.n}.avif`} alt={`${t.title}: after`} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                  <figcaption className="absolute left-3 top-3 rounded-full bg-brand px-3 py-1 text-xs font-medium text-white">After</figcaption>
                </figure>
              </div>
              <div className="px-6 py-5">
                <h3 className="font-serif text-2xl font-semibold text-brand-ink">{t.title}</h3>
                <p className="mt-1 text-gray-600">{t.text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const POINTS = [
  { title: "Full-Service Design", text: "Complete transformation from planning to installation." },
  { title: "Quality Materials", text: "Durable materials chosen with care and sourced responsibly." },
  { title: "Signature Aesthetic", text: "Calm, minimal, nature-inspired designs tailored to you." },
];

/** Two overlapping interior photos, used on home and interior design pages. */
export function InteriorCollage({ priority = false }: { priority?: boolean }) {
  return (
    <div className="relative h-[340px] sm:h-[420px]">
      <div className="absolute left-0 top-0 h-[230px] w-[62%] overflow-hidden rounded-2xl shadow-lg sm:h-[300px]">
        <Image src="/interior-design/interior-1.jpg" alt="Living space styled by AeraLiving" fill priority={priority} sizes="(min-width: 1024px) 30vw, 60vw" className="object-cover" />
      </div>
      <div className="absolute bottom-0 right-0 h-[210px] w-[56%] overflow-hidden rounded-2xl border-4 border-white shadow-lg sm:h-[280px]">
        <Image src="/interior-design/interior-2.jpg" alt="Decor detail designed by AeraLiving" fill priority={priority} sizes="(min-width: 1024px) 28vw, 56vw" className="object-cover" />
      </div>
    </div>
  );
}

export function InteriorTeaser() {
  return (
    <section className="bg-white py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-6 lg:grid-cols-2 lg:gap-20">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-sage">Interior design</p>
          <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight text-brand-ink lg:text-5xl">Bespoke Interior Design Services</h2>
          <p className="mt-5 max-w-xl leading-relaxed text-gray-600">
            Our design team creates nature-inspired interiors that blend comfort with calm. From concept to completion, we craft spaces that reflect your story and elevate everyday living.
          </p>
          <ul className="mt-8 space-y-5">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sage text-white">
                  <Check size={16} aria-hidden />
                </span>
                <div>
                  <p className="font-medium text-brand-ink">{p.title}</p>
                  <p className="text-sm text-gray-600">{p.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/interior-design" className="mt-10 inline-flex items-center gap-3 rounded-full bg-brand-dark px-7 py-3 font-medium text-white transition hover:bg-brand">
            Explore Our Work <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <InteriorCollage />
      </div>
    </section>
  );
}
