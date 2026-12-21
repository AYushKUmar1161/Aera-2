import type { PriceRules } from "./types";

export type PropertyOption = { slug: string; name: string; pricePerNight: number; guests: number; pricing: PriceRules };

/** Turn property records into the small list the booking forms need (active properties only). */
export function toOptions(list: { slug: string; name: string; pricePerNight: number; guests: number; pricing: PriceRules; active: boolean }[]): PropertyOption[] {
  return list.filter((p) => p.active).map(({ slug, name, pricePerNight, guests, pricing }) => ({ slug, name, pricePerNight, guests, pricing }));
}
