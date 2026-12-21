import { NextResponse } from "next/server";
import { createReview, listReviews } from "@/lib/data";
import { errorResponse, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// GET /api/reviews -> { ok, reviews: [{ id, name, rating, text, propertySlug, createdAt }] } (published only)
export async function GET() {
  try {
    const reviews = (await listReviews("approved")).map(({ id, name, rating, text, propertySlug, createdAt }) => ({ id, name, rating, text, propertySlug, createdAt }));
    return NextResponse.json({ ok: true, reviews });
  } catch (err) {
    return errorResponse(err);
  }
}

// POST /api/reviews { name, rating (1-5), text, propertySlug? } -> 201 { ok: true } (waits for approval)
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (body.website) return NextResponse.json({ ok: true }, { status: 201 }); // honeypot
    await createReview(body);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
