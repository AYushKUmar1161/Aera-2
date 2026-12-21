import type { Metadata } from "next";
import ReviewCard from "@/components/site/ReviewCard";
import ReviewForm from "@/components/site/ReviewForm";
import SectionHeading from "@/components/site/SectionHeading";
import Stars from "@/components/site/Stars";
import { getPublishedReviews } from "@/components/site/reviewsData";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Guest Reviews",
  description: "Read what guests say about their AeraLiving stays in Dehradun, and share your own experience.",
};

export default async function ReviewsPage() {
  const { reviews, ok } = await getPublishedReviews();
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  return (
    <>
      <section className="py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading as="h1" eyebrow="Guest stories" title="Guest Reviews" intro="Honest words from people who have stayed in our homes." />

          {reviews.length > 0 && (
            <div className="mx-auto mt-8 flex w-fit flex-col items-center gap-2 rounded-2xl bg-white px-8 py-5 shadow-sm sm:flex-row sm:gap-4">
              <span className="font-serif text-4xl font-semibold text-brand-ink">{avg.toFixed(1)}</span>
              <Stars rating={avg} size={20} />
              <span className="text-sm text-gray-500">from {reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span>
            </div>
          )}

          {reviews.length > 0 ? (
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {reviews.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
          ) : (
            <p className="mx-auto mt-10 max-w-xl rounded-2xl bg-white p-8 text-center text-gray-600 shadow-sm">
              {ok ? "No reviews have been published yet. Be the first to share your stay!" : "Reviews can't be loaded right now. Please try again in a little while."}
            </p>
          )}
        </div>
      </section>

      <section id="write-review" className="scroll-mt-24 bg-white py-16 md:py-24">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <SectionHeading title="Share Your Experience" intro="Stayed with us? Tell future guests what it was like." />
          <div className="mt-10">
            <ReviewForm />
          </div>
        </div>
      </section>
    </>
  );
}
