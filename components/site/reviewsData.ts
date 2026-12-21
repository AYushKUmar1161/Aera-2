import { listReviews } from "@/lib/data";
import type { PublicReview } from "./ReviewCard";

/**
 * Published reviews for server components. Never throws: if the database is
 * unreachable (or slow) the page still renders, just without reviews.
 */
export async function getPublishedReviews(timeoutMs = 4000): Promise<{ reviews: PublicReview[]; ok: boolean }> {
  try {
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), timeoutMs));
    const list = await Promise.race([listReviews("approved"), timeout]);
    return {
      ok: true,
      reviews: list.map(({ id, name, rating, text, propertySlug, createdAt }) => ({ id, name, rating, text, propertySlug, createdAt })),
    };
  } catch {
    return { ok: false, reviews: [] };
  }
}
