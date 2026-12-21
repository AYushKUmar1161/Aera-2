import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { db, COL } from "./db";
import type { Role, StaffMember } from "./types";

const COOKIE = "aera_su";
const SESSION_DAYS = 7;

function secret(): string {
  const s = process.env.SU_SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SU_SESSION_SECRET is not set (at least 16 characters) in .env.local.");
  return s;
}

/* A password changed in Settings is stored hashed in the database and wins over SU_PASSWORD.
   Set SU_PASSWORD_RESET=1 in .env.local to ignore it (if it is forgotten) and use SU_PASSWORD again. */
type AuthDoc = { hash: string; salt: string; version: string; changedAt: string };
const cache = globalThis as unknown as { __aeraAuth?: { doc: AuthDoc | null; at: number } };

async function authDoc(): Promise<AuthDoc | null> {
  if (process.env.SU_PASSWORD_RESET === "1") return null;
  const c = cache.__aeraAuth;
  if (c && Date.now() - c.at < 30_000) return c.doc;
  try {
    const snap = await db().collection(COL.settings).doc("auth").get();
    const doc = snap.exists ? (snap.data() as AuthDoc) : null;
    cache.__aeraAuth = { doc, at: Date.now() };
    return doc;
  } catch {
    return c?.doc ?? null; // database down: keep what we knew
  }
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 32).toString("base64url");
}

async function sign(payload: string): Promise<string> {
  // The password version is part of the signature, so changing the password signs everyone out.
  const version = (await authDoc())?.version ?? "";
  return createHmac("sha256", secret() + version).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function passwordConfigured(): Promise<boolean> {
  return Boolean((process.env.SU_PASSWORD || "").trim()) || Boolean(await authDoc());
}

export async function passwordSource(): Promise<{ source: "settings" | "env"; changedAt?: string }> {
  const doc = await authDoc();
  return doc ? { source: "settings", changedAt: doc.changedAt } : { source: "env" };
}

export async function checkPassword(input: string): Promise<boolean> {
  if (!input) return false;
  const doc = await authDoc();
  if (doc) {
    const a = Buffer.from(hashPassword(input.trim(), doc.salt));
    const b = Buffer.from(doc.hash);
    return a.length === b.length && timingSafeEqual(a, b);
  }
  const expected = (process.env.SU_PASSWORD || "").trim();
  if (!expected) return false;
  const a = createHmac("sha256", "pw").update(input.trim()).digest();
  const b = createHmac("sha256", "pw").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Change the dashboard password. Returns an error message, or null when changed. */
export async function changePassword(current: string, next: string, confirm: string): Promise<string | null> {
  if (!(await checkPassword(current))) return "The current password is wrong.";
  const pw = next.trim();
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw !== confirm.trim()) return "The two new passwords don't match.";
  if (pw === current.trim()) return "Choose a password different from the current one.";
  const salt = randomBytes(16).toString("base64url");
  const doc: AuthDoc = { hash: hashPassword(pw, salt), salt, version: randomBytes(8).toString("hex"), changedAt: new Date().toISOString() };
  await db().collection(COL.settings).doc("auth").set(doc);
  cache.__aeraAuth = { doc, at: Date.now() };
  return null;
}

/* ------------------------------------------------------------------ who is signed in */

import { ACCESS, can, homeFor, type Area, type User } from "./access";
export { ACCESS, can, homeFor, type Area, type User };

const staffCache = globalThis as unknown as { __aeraStaff?: Map<string, { doc: StaffMember | null; at: number }> };

export async function getStaffMember(id: string, fresh = false): Promise<StaffMember | null> {
  const map = (staffCache.__aeraStaff ??= new Map());
  const c = map.get(id);
  if (!fresh && c && Date.now() - c.at < 30_000) return c.doc;
  try {
    const snap = await db().collection(COL.staff).doc(id).get();
    const doc = snap.exists ? ({ id: snap.id, ...snap.data() } as StaffMember) : null;
    map.set(id, { doc, at: Date.now() });
    return doc;
  } catch {
    return c?.doc ?? null;
  }
}

export function forgetStaff(id: string): void {
  staffCache.__aeraStaff?.delete(id);
}

export function hashStaffPassword(password: string): { hash: string; salt: string; version: string } {
  const salt = randomBytes(16).toString("base64url");
  return { hash: hashPassword(password.trim(), salt), salt, version: randomBytes(8).toString("hex") };
}

/** Check a staff username and password. Returns the member, or null. */
export async function checkStaffLogin(username: string, password: string): Promise<StaffMember | null> {
  const u = username.trim().toLowerCase();
  if (!u || !password) return null;
  const snap = await db().collection(COL.staff).where("username", "==", u).limit(1).get();
  const doc = snap.docs[0];
  if (!doc) {
    hashPassword(password, "timing-equaliser"); // same work as a real check
    return null;
  }
  const m = { id: doc.id, ...doc.data() } as StaffMember;
  const a = Buffer.from(hashPassword(password.trim(), m.salt));
  const b = Buffer.from(m.hash);
  if (!(a.length === b.length && timingSafeEqual(a, b)) || !m.active) return null;
  return m;
}

async function staffSign(payload: string, version: string): Promise<string> {
  return createHmac("sha256", secret() + "staff" + version).update(payload).digest("base64url");
}

async function setCookie(value: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.LOCAL_HTTP !== "1",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function startSession(): Promise<void> {
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  const payload = Buffer.from(JSON.stringify({ r: "su", e: expires })).toString("base64url");
  await setCookie(`${payload}.${await sign(payload)}`);
}

/** Staff sessions are signed with the member's own version, so a password reset or removal signs them out. */
export async function startStaffSession(m: StaffMember): Promise<void> {
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  const payload = Buffer.from(JSON.stringify({ r: "staff", id: m.id, e: expires })).toString("base64url");
  await setCookie(`${payload}.${await staffSign(payload, m.version)}`);
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

/** The signed-in person, or null. */
export async function currentUser(): Promise<User | null> {
  try {
    const store = await cookies();
    const token = store.get(COOKIE)?.value;
    if (!token) return null;
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.e !== "number" || data.e <= Date.now()) return null;
    if (data.r === "su") return safeEqual(sig, await sign(payload)) ? { id: "owner", name: "Owner", role: "owner" } : null;
    if (data.r === "staff" && typeof data.id === "string") {
      const m = await getStaffMember(data.id);
      if (!m || !m.active || !safeEqual(sig, await staffSign(payload, m.version))) return null;
      return { id: m.id, name: m.name, role: m.role };
    }
    return null;
  } catch {
    return null;
  }
}

export async function isSu(): Promise<boolean> {
  return (await currentUser()) !== null;
}

/** For pages: send visitors who are not signed in to the login page, and staff to their own home page. */
export async function requireSu(area: Area = "front"): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/su/login");
  if (!can(user, area)) redirect(homeFor(user.role));
  return user;
}

/** For server actions and API routes: refuse when not signed in or not allowed. */
export async function assertSu(area: Area = "front"): Promise<User> {
  const user = await currentUser();
  if (!user) throw new Error("Not signed in. Please log in again.");
  if (!can(user, area)) throw new Error("Not allowed: your account can't do this. Ask the owner.");
  return user;
}
