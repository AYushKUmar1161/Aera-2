import { NextResponse } from "next/server";
import { createRequest } from "@/lib/data";
import { errorResponse, readJson } from "@/lib/http";

// POST /api/requests  { propertySlug, name, phone, email?, guests, checkIn, checkOut, message? }
// -> 201 { ok: true, id, nights, quote, propertyName }  |  400 { ok: false, error }
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (body.website) return NextResponse.json({ ok: true, id: "", nights: 0, quote: 0, propertyName: "" }, { status: 201 }); // honeypot
    const result = await createRequest(body);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
