import type { Metadata } from "next";
import { liveListings } from "@/components/site/liveListings";
import LocationCard from "@/components/site/LocationCard";
import SectionHeading from "@/components/site/SectionHeading";

export const metadata: Metadata = {
  title: "Our Stays",
  description: "Browse AeraLiving's curated holiday homes in Dehradun: studios, 2BHK and 4BHK stays with check-in, availability and prices.",
};

export const revalidate = 300;

export default async function LocationsPage() {
  const listings = await liveListings();
  return (
    <section className="py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-6">
        <SectionHeading
          as="h1"
          eyebrow="Dehradun, Uttarakhand"
          title="Our Stays"
          intro="Pick a home, choose your dates and send a booking request. We'll call you to confirm and share payment details."
        />
        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {listings.map((l, i) => (
            <LocationCard key={l.slug} listing={l} priority={i < 4} />
          ))}
        </div>
        <div className="mx-auto mt-14 grid max-w-4xl grid-cols-1 gap-4 text-sm text-gray-600 sm:grid-cols-3">
          <p className="rounded-2xl bg-white p-5 shadow-sm"><span className="block font-medium text-brand-ink">Check-in & check-out</span>11:00 AM both days. Early or late on request.</p>
          <p className="rounded-2xl bg-white p-5 shadow-sm"><span className="block font-medium text-brand-ink">50% advance</span>Confirms your booking; the rest is paid at check-in.</p>
          <p className="rounded-2xl bg-white p-5 shadow-sm"><span className="block font-medium text-brand-ink">Free cancellation</span>Full refund more than 7 days before check-in.</p>
        </div>
      </div>
    </section>
  );
}
