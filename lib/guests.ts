/** One key per guest, so bookings and requests from the same person group together. */
export function guestKey(phone: string, email: string, name: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length >= 10) return "p" + digits.slice(-10);
  if (email) return "e" + email.trim().toLowerCase();
  return "n" + (name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

