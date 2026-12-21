import { NextResponse } from "next/server";
import { getProperty, takenNights, UserError } from "@/lib/data";
import { addDays, isDate, today } from "@/lib/dates";
import { errorResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

// GET /api/availability?property=retro-den[&from=YYYY-MM-DD&to=YYYY-MM-DD]
// -> { ok, property, pricePerNight, maxGuests, taken: ["YYYY-MM-DD", ...] }
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const property = await getProperty(url.searchParams.get("property") ?? "");
    if (!property || !property.active) throw new UserError("Unknown property.");
    const from = isDate(url.searchParams.get("from")) ? url.searchParams.get("from")! : today();
    let to = isDate(url.searchParams.get("to")) ? url.searchParams.get("to")! : addDays(from, 365);
    if (to > addDays(from, 730)) to = addDays(from, 730);
    const taken = await takenNights(property.slug, from, to);
    return NextResponse.json({ ok: true, property: property.slug, pricePerNight: property.pricePerNight, pricing: property.pricing, maxGuests: property.guests, from, to, taken });
  } catch (err) {
    return errorResponse(err);
  }
}
