import { NextResponse } from "next/server";
import { UserError } from "./data";

/** Turn errors into a JSON answer: user mistakes as 400, anything else as 500 without details. */
export function errorResponse(err: unknown) {
  if (err instanceof UserError) return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
  console.error(err);
  return NextResponse.json({ ok: false, error: "Something went wrong. Please try again." }, { status: 500 });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > 20_000) throw new UserError("Request too large.");
  try {
    const data = JSON.parse(text);
    return data && typeof data === "object" ? data : {};
  } catch {
    throw new UserError("Invalid request.");
  }
}
