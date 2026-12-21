import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { liveListings } from "@/components/site/liveListings";
import Hero from "@/components/site/Hero";
import Metrics from "@/components/site/Metrics";
import LocationCard from "@/components/site/LocationCard";
import SectionHeading from "@/components/site/SectionHeading";
import ReviewCard from "@/components/site/ReviewCard";
import { DesignPhilosophy, InteriorTeaser, Services, Transformations } from "@/components/site/DesignSections";
import { getPublishedReviews } from "@/components/site/reviewsData";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const listings = await liveListings();
  const { reviews } = await getPublishedReviews();
  const latest = reviews.slice(0, 3);

  return (
    <>
      <Hero />
      <Metrics />

      <section className="py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="Stay with us"
            title="Our Curated Locations"
            intro="Each property is handpicked and thoughtfully designed to offer a stay that feels personal, calm and memorable."
          />
          <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((l, i) => (
              <LocationCard key={l.slug} listing={l} priority={i < 2} />
            ))}
          </div>
          <div className="mt-12 text-center">
            <Link href="/locations" className="inline-flex items-center gap-2 font-medium text-brand-dark hover:underline">
              Compare all stays <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <InteriorTeaser />
      <Services />
      <DesignPhilosophy />
      <Transformations limit={2} id="home-transformations" />

      <section className="bg-white py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading eyebrow="Guest stories" title="What Our Guests Say" />
          {latest.length > 0 ? (
            <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
              {latest.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
          ) : (
            <p className="mx-auto mt-8 max-w-xl text-center text-gray-600">
              Our guests rate us 4.77 on Airbnb. Stayed with us recently? We&apos;d love to hear from you.
            </p>
          )}
          <div className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/reviews" className="rounded-full border border-gray-300 px-6 py-3 text-sm font-medium text-brand-ink hover:bg-cream">
              Read all reviews
            </Link>
            <Link href="/reviews#write-review" className="rounded-full bg-brand-dark px-6 py-3 text-sm font-medium text-white hover:bg-brand">
              Write a review
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-brand-dark py-20 text-white md:py-24">
        <div className="mx-auto max-w-4xl px-6 text-center">
          <h2 className="font-serif text-4xl font-semibold md:text-5xl">Your Dehradun escape is waiting</h2>
          <p className="mx-auto mt-5 max-w-2xl text-white/80">
            Pick your dates, send a booking request in under a minute, and we&apos;ll call you to confirm.
          </p>
          <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link href="/locations" className="rounded-full bg-white px-7 py-3.5 font-medium text-brand-ink hover:bg-white/90">
              Check availability
            </Link>
            <Link href="/faq" className="rounded-full border border-white/50 px-7 py-3.5 font-medium text-white hover:bg-white/10">
              Read the FAQ
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
