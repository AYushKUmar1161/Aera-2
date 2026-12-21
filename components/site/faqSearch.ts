import type { FAQItem } from "@/content/siteContent";

const STOP = new Set(
  "a an and are as at be by can do does for from have how i in is it me my of on or our the to we what when where which who why will with you your there this that any".split(" "),
);

// Words guests use that map onto the words the FAQ uses.
const SYNONYMS: Record<string, string[]> = {
  price: ["payment", "advance", "pay"],
  cost: ["payment", "advance", "pay"],
  rate: ["payment", "pay"],
  money: ["payment", "refund"],
  pay: ["payment", "advance"],
  deposit: ["advance", "payment"],
  cancel: ["cancellation", "refund"],
  cancellation: ["refund"],
  refund: ["cancellation"],
  time: ["timings", "check-in", "check-out"],
  timing: ["timings", "check-in", "check-out"],
  checkin: ["check-in"],
  checkout: ["check-out"],
  arrive: ["check-in"],
  leave: ["check-out"],
  early: ["check-in"],
  late: ["check-out"],
  pet: ["pets"],
  dog: ["pets"],
  cat: ["pets"],
  smoke: ["smoking"],
  rules: ["house", "rules"],
  wifi: ["amenities", "wifi"],
  internet: ["wifi", "amenities"],
  parking: ["amenities", "parking"],
  kitchen: ["amenities", "kitchen"],
  facilities: ["amenities"],
  book: ["booking", "book", "guests"],
  booking: ["book", "guests"],
  reserve: ["book", "booking"],
  airbnb: ["airbnb", "platforms"],
  location: ["located", "dehradun"],
  where: ["located"],
  owner: ["partner", "owners"],
  partner: ["partner", "owner"],
  bhk: ["2bhk", "4bhk", "types"],
  rooms: ["bhk", "types"],
  villa: ["villas", "types"],
  housekeeping: ["housekeeping", "rules"],
  cleaning: ["housekeeping"],
};

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ""))
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function stem(w: string): string {
  return w.length > 4 ? w.replace(/(ings|ing|ies|es|s)$/, "") : w;
}

/** Keyword search over the FAQ; returns the best matches first (no AI, no network). */
export function searchFaqs(faqs: FAQItem[], query: string, limit = 3): FAQItem[] {
  const base = words(query);
  if (!base.length) return [];
  const terms = new Set<string>();
  for (const w of base) {
    terms.add(stem(w));
    for (const s of SYNONYMS[w] ?? SYNONYMS[stem(w)] ?? []) terms.add(stem(s));
  }
  const scored = faqs.map((f) => {
    const q = words(f.question).map(stem);
    const a = words(f.answer.join(" ")).map(stem);
    let score = 0;
    for (const t of terms) {
      if (q.some((w) => w === t || (t.length > 3 && w.startsWith(t)))) score += 3;
      if (a.some((w) => w === t || (t.length > 3 && w.startsWith(t)))) score += 1;
    }
    return { f, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((s) => s.f);
}
