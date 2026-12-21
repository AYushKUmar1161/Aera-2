import { LOCATION_LISTINGS, PROPERTY_DATA } from "@/content/siteContent";

/** Friendly display name for a property slug ("Room 4O4", "Retro Den" ...). */
export function listingName(slug: string): string {
  return LOCATION_LISTINGS.find((l) => l.slug === slug)?.name ?? PROPERTY_DATA[slug]?.name ?? "";
}

export const PROPERTY_OPTIONS = LOCATION_LISTINGS.map((l) => ({ slug: l.slug, name: l.name }));

