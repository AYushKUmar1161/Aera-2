import Image from "next/image";
import Link from "next/link";
import { BedDouble, Bath, Star, Users } from "lucide-react";
import type { ListingLocation } from "@/content/siteContent";

type Listing = ListingLocation & { pricePerNight?: number };

export default function LocationCard({ listing, priority = false }: { listing: Listing; priority?: boolean }) {
  const reviews = typeof listing.reviews === "number" ? `${listing.reviews} reviews` : listing.reviews;
  return (
    <Link
      href={`/locations/${listing.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <Image
          src={listing.image}
          alt={`${listing.name}, ${listing.city}`}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-brand-ink">
          <Star size={12} aria-hidden className="fill-amber-400 text-amber-400" />
          {(listing.rating % 1 ? String(Math.round(listing.rating * 100) / 100) : listing.rating.toFixed(1))} · {reviews}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] uppercase tracking-[0.2em] text-gray-500">{listing.city}</p>
        <h3 className="mt-1 font-serif text-2xl font-semibold text-brand-ink">{listing.name}</h3>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
          <li className="inline-flex items-center gap-1.5"><Users size={15} aria-hidden /> {listing.guests} guests</li>
          <li className="inline-flex items-center gap-1.5"><BedDouble size={15} aria-hidden /> {listing.bedrooms} {listing.bedrooms === 1 ? "bedroom" : "bedrooms"}</li>
          <li className="inline-flex items-center gap-1.5"><Bath size={15} aria-hidden /> {listing.bathrooms} {listing.bathrooms === 1 ? "bath" : "baths"}</li>
        </ul>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Highlights">
          {listing.tags.map((t) => (
            <li key={t} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs text-brand-dark">{t}</li>
          ))}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p className="text-brand-ink">
            <span className="font-semibold">{listing.pricePerNight ? `₹${listing.pricePerNight.toLocaleString("en-IN")}` : listing.price}</span>
            <span className="text-sm text-gray-500"> / night</span>
          </p>
          <span className="text-sm font-medium text-brand group-hover:underline">View stay →</span>
        </div>
      </div>
    </Link>
  );
}
