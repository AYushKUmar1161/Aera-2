// Pricing rules for a stay. No server code here: the booking form and the website widget use it too.
import type { LongStayDiscount, PriceRules, Season } from "./types";

const DAY = 86_400_000;

function nightsOf(checkIn: string, checkOut: string): string[] {
  const out: string[] = [];
  let t = Date.parse(checkIn + "T00:00:00Z");
  const end = Date.parse(checkOut + "T00:00:00Z");
  while (t < end && out.length < 400) {
    out.push(new Date(t).toISOString().slice(0, 10));
    t += DAY;
  }
  return out;
}

/** Friday and Saturday nights are weekend nights. */
export function isWeekendNight(date: string): boolean {
  const d = new Date(date + "T00:00:00Z").getUTCDay();
  return d === 5 || d === 6;
}

export function seasonFor(rules: PriceRules, date: string): Season | undefined {
  return rules.seasons.find((s) => s.start <= date && date <= s.end && s.price > 0);
}

export function nightPrice(rules: PriceRules, date: string): { price: number; label: string } {
  const season = seasonFor(rules, date);
  if (season) return { price: season.price, label: season.name || "Special dates" };
  if (rules.weekendPrice > 0 && isWeekendNight(date)) return { price: rules.weekendPrice, label: "Weekend" };
  return { price: rules.base, label: "Standard" };
}

export function longStayFor(rules: PriceRules, nights: number): LongStayDiscount | undefined {
  return [...rules.longStay]
    .filter((d) => d.minNights > 0 && d.percent > 0 && nights >= d.minNights)
    .sort((a, b) => b.percent - a.percent)[0];
}

export type Quote = {
  nights: number;
  groups: { label: string; price: number; count: number }[];
  subtotal: number;
  discountPercent: number;
  discount: number;
  total: number;
};

export function quoteStay(rules: PriceRules, checkIn: string, checkOut: string): Quote {
  const nights = nightsOf(checkIn, checkOut);
  const map = new Map<string, { label: string; price: number; count: number }>();
  let subtotal = 0;
  for (const d of nights) {
    const { price, label } = nightPrice(rules, d);
    subtotal += price;
    const key = `${label}|${price}`;
    const g = map.get(key) ?? { label, price, count: 0 };
    g.count++;
    map.set(key, g);
  }
  const ls = longStayFor(rules, nights.length);
  const discountPercent = ls?.percent ?? 0;
  const discount = Math.round((subtotal * discountPercent) / 100);
  return { nights: nights.length, groups: [...map.values()], subtotal, discountPercent, discount, total: subtotal - discount };
}

export function simpleRules(base: number): PriceRules {
  return { base, weekendPrice: 0, seasons: [], longStay: [] };
}
