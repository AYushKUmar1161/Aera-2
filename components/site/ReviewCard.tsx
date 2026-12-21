import Stars from "./Stars";
import { prettyDate } from "./contact";
import { listingName } from "./listings";

export type PublicReview = { id: string; name: string; rating: number; text: string; propertySlug: string; createdAt: string };

export default function ReviewCard({ review }: { review: PublicReview }) {
  const property = review.propertySlug ? listingName(review.propertySlug) : "";
  return (
    <article className="flex h-full flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
      <Stars rating={review.rating} />
      <p className="mt-4 flex-1 whitespace-pre-line break-words leading-relaxed text-gray-700">&ldquo;{review.text}&rdquo;</p>
      <div className="mt-5 flex items-center gap-3 border-t border-gray-100 pt-4">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-serif text-lg font-semibold text-brand-dark">
          {review.name.trim().charAt(0).toUpperCase() || "G"}
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium text-brand-ink">{review.name}</p>
          <p className="text-xs text-gray-500">
            {property ? `${property} · ` : ""}
            {prettyDate(review.createdAt)}
          </p>
        </div>
      </div>
    </article>
  );
}
