import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bath, BedDouble, ChevronLeft, Clock, ExternalLink, MapPin, Star, Users } from "lucide-react";
import { LOCATION_LISTINGS, PROPERTY_DATA } from "@/content/siteContent";
import PhotoGallery from "@/components/site/PhotoGallery";
import Amenities from "@/components/site/Amenities";
import BookingWidget from "@/components/site/BookingWidget";
import { listingName } from "@/components/site/listings";
import { rupees, whatsappLink } from "@/components/site/contact";
import { getProperty } from "@/lib/data";

type Props = { params: Promise<{ slug: string }> };

// Static pages, refreshed every few minutes so the nightly price follows the dashboard settings.
export const revalidate = 300;

/** Current nightly price from the owner's settings; falls back to the content price if the database is unavailable. */
async function livePrice(slug: string, fallback: number): Promise<number> {
  try {
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000));
    const info = await Promise.race([getProperty(slug), timeout]);
    return info?.pricePerNight || fallback;
  } catch {
    return fallback;
  }
}

export function generateStaticParams() {
  return Object.keys(PROPERTY_DATA).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = PROPERTY_DATA[slug];
  if (!p) return { title: "Stay not found" };
  const name = listingName(slug) || p.name;
  return {
    title: `${name}, ${p.city}`,
    description: p.description.slice(0, 160),
    openGraph: { title: `${name} | Aera Living`, description: p.description.slice(0, 200), images: p.collageImages.slice(0, 1) },
  };
}

export default async function PropertyPage({ params }: Props) {
  const { slug } = await params;
  const p = PROPERTY_DATA[slug];
  if (!p) notFound();

  const listing = LOCATION_LISTINGS.find((l) => l.slug === slug);
  const name = listingName(slug) || p.name;
  const reviews = typeof p.reviews === "number" ? `${p.reviews} reviews` : p.reviews;
  const others = LOCATION_LISTINGS.filter((l) => l.slug !== slug);
  const price = await livePrice(slug, p.price);

  const facts = [
    { icon: Users, label: `Up to ${p.guests} guests` },
    { icon: BedDouble, label: `${p.bedrooms} ${p.bedrooms === 1 ? "bedroom" : "bedrooms"}` },
    { icon: Bath, label: `${p.bathrooms} ${p.bathrooms === 1 ? "bathroom" : "bathrooms"}` },
    { icon: Clock, label: "Check-in & out 11 AM" },
  ];

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-10">
        <Link href="/locations" className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-brand-dark">
          <ChevronLeft size={16} aria-hidden /> All stays
        </Link>

        <header className="mt-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-serif text-4xl font-semibold leading-tight text-brand-ink md:text-5xl">{name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
              <span className="inline-flex items-center gap-1">
                <Star size={15} aria-hidden className="fill-amber-400 text-amber-400" />
                {(p.rating % 1 ? String(Math.round(p.rating * 100) / 100) : p.rating.toFixed(1))} · {reviews}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={15} aria-hidden /> {p.city}
              </span>
            </p>
          </div>
          <a href="#book" className="hidden rounded-full bg-brand-dark px-6 py-3 text-sm font-medium text-white hover:bg-brand md:inline-flex">
            Check availability
          </a>
        </header>

        <div className="mt-6">
          <PhotoGallery name={name} collage={p.collageImages} sections={p.photoSections} />
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_340px] lg:gap-16 lg:py-14">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="about-stay">
            <h2 id="about-stay" className="font-serif text-3xl font-semibold text-brand-ink">About this stay</h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {facts.map(({ icon: Icon, label }) => (
                <li key={label} className="flex flex-col items-start gap-2 rounded-xl border border-black/5 bg-white p-4 text-sm text-gray-700">
                  <Icon size={20} aria-hidden className="text-brand" />
                  {label}
                </li>
              ))}
            </ul>
            <p className="mt-6 whitespace-pre-line leading-relaxed text-gray-700">{p.description}</p>
            {listing && listing.tags.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Highlights">
                {listing.tags.map((t) => (
                  <li key={t} className="rounded-full bg-brand-soft px-3 py-1 text-xs text-brand-dark">{t}</li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="amenities" className="border-t border-black/5 pt-10">
            <h2 id="amenities" className="font-serif text-3xl font-semibold text-brand-ink">What this place offers</h2>
            <div className="mt-6">
              <Amenities sections={p.amenitiesDetailed} />
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
            <p className="font-serif text-3xl font-semibold text-brand-ink">
              {rupees(price)} <span className="font-sans text-sm font-normal text-gray-500">/ night</span>
            </p>
            <p className="mt-1 text-xs text-gray-500">Whole home, up to {p.guests} guests</p>
            <ul className="mt-4 space-y-2 text-sm text-gray-600">
              <li>• 50% advance confirms your booking</li>
              <li>• Full refund if cancelled 7+ days before</li>
              <li>• Caretaker and 24/7 support</li>
            </ul>
            <a href="#book" className="mt-5 block rounded-full bg-brand-dark px-6 py-3 text-center font-medium text-white hover:bg-brand">
              Choose dates
            </a>
            <a
              href={whatsappLink(`Hi AeraLiving, I'm interested in ${name}. Could you share availability and prices?`)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 block rounded-full border border-gray-300 px-6 py-3 text-center text-sm font-medium text-brand-ink hover:bg-cream"
            >
              Ask on WhatsApp
            </a>
          </div>
        </aside>
      </div>

      <section id="book" aria-labelledby="book-title" className="scroll-mt-20 bg-brand-soft/60 py-12 md:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="book-title" className="font-serif text-3xl font-semibold text-brand-ink md:text-4xl">Check availability &amp; request to book</h2>
          <p className="mt-2 max-w-2xl text-gray-600">
            Pick your dates and send a request. Nothing is charged online. We&apos;ll call you to confirm and share payment details.
          </p>
          <div className="mt-8">
            <BookingWidget slug={slug} name={name} fallbackPrice={price} fallbackGuests={p.guests} />
          </div>
        </div>
      </section>

      <section aria-labelledby="location" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16">
        <h2 id="location" className="font-serif text-3xl font-semibold text-brand-ink">Where you&apos;ll be</h2>
        <p className="mt-2 text-gray-600">{p.map.title} · {p.city}</p>
        <div className="mt-6 overflow-hidden rounded-2xl border border-black/5 bg-gray-100">
          <iframe
            src={p.map.embed}
            title={`Map showing ${name}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-[320px] w-full border-0 md:h-[420px]"
          />
        </div>
        <a href={p.map.link} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-dark hover:underline">
          Open in Google Maps <ExternalLink size={14} aria-hidden />
        </a>
        <p className="mt-2 text-xs text-gray-500">The exact address is shared after your booking is confirmed.</p>
      </section>

      {others.length > 0 && (
        <section aria-labelledby="more-stays" className="border-t border-black/5 bg-white py-12 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 id="more-stays" className="font-serif text-3xl font-semibold text-brand-ink">More stays in Dehradun</h2>
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/locations/${o.slug}`} className="block rounded-2xl border border-black/5 bg-cream p-5 hover:border-brand/30 hover:shadow-sm">
                    <p className="font-serif text-2xl font-semibold text-brand-ink">{o.name}</p>
                    <p className="mt-1 text-sm text-gray-600">
                      {o.guests} guests · {o.bedrooms} {o.bedrooms === 1 ? "bedroom" : "bedrooms"} · {o.price}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
