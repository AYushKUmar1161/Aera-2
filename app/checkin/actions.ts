"use server";

import { submitGuestCheckin, UserError } from "@/lib/data";

const tries = new Map<string, { n: number; at: number }>();

/** Called from the guest's own check-in page. No login: the secret link is the key. */
export async function submitGuestCheckinAction(token: string, form: Record<string, string>): Promise<{ ok: boolean; error?: string }> {
  const t = tries.get(token);
  const fresh = !t || Date.now() - t.at > 10 * 60_000;
  const n = fresh ? 1 : t.n + 1;
  tries.set(token, { n, at: fresh ? Date.now() : t!.at });
  if (n > 20) return { ok: false, error: "Too many tries. Please wait a few minutes." };
  try {
    await submitGuestCheckin(String(token), form);
    return { ok: true };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "Something went wrong. Please try again or contact your host." };
  }
}
