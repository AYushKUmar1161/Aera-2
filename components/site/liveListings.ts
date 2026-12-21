// Server only: reads live prices from the database.
import { LOCATION_LISTINGS, PROPERTY_DATA } from "@/content/siteContent";
import { getProperties } from "@/lib/data";

export type LiveListing = (typeof LOCATION_LISTINGS)[number] & { pricePerNight: number };

/**
 * Listings with the nightly price set in the dashboard, leaving out properties switched off there.
 * Falls back to the content prices if the database can't be reached (for example during a build).
 */
export async function liveListings(): Promise<LiveListing[]> {
  const fallback = LOCATION_LISTINGS.map((l) => ({ ...l, pricePerNight: PROPERTY_DATA[l.slug]?.price ?? 0 }));
  try {
    const props = await Promise.race([
      getProperties(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000)),
    ]);
    return fallback
      .filter((l) => props.find((p) => p.slug === l.slug)?.active !== false)
      .map((l) => ({ ...l, pricePerNight: props.find((p) => p.slug === l.slug)?.pricePerNight ?? l.pricePerNight }));
  } catch {
    return fallback;
  }
}
