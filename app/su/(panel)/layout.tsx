import type { Metadata } from "next";
import { cookies } from "next/headers";
import { after } from "next/server";
import { requireSu } from "@/lib/auth";
import { ensureDailyBackup } from "@/lib/backup";
import { isLow, listBookings, listHousekeeping, listMaintenance, listRequests, listReviews, listSupplies } from "@/lib/data";
import { addDays, today } from "@/lib/dates";
import { remindersFor } from "@/lib/reminders";
import { Toaster, TopNav } from "@/components/su/client";
import { BroChat } from "@/components/su/BroChat";
import { assistantEngine, assistantReady } from "@/lib/assistant";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSu("ops");
  const dark = (await cookies()).get("aera_theme")?.value === "dark";
  const t = today();
  const counts: Record<string, number> = {};
  try {
    const [requests, reviews, maintenance, bookings, rooms] = await Promise.all([
      listRequests("new"),
      listReviews("pending"),
      listMaintenance(),
      listBookings({ from: addDays(t, -1), to: addDays(t, 1) }),
      listHousekeeping(t),
    ]);
    counts["/su/requests"] = requests.length;
    counts["/su/reviews"] = reviews.length;
    counts["/su/maintenance"] = maintenance.filter((m) => m.status === "open").length;
    // Rooms whose guests leave today and that are not marked clean yet.
    const leaving = new Set(bookings.filter((b) => b.checkOut === t && b.status !== "cancelled").map((b) => b.propertySlug));
    counts["/su/housekeeping"] = [...leaving].filter((slug) => {
      const s = rooms.get(slug)?.status;
      return s !== "clean" && s !== "inspected";
    }).length;
    const r = await remindersFor(user);
    counts["/su/reminders"] = r.count;
    counts["/su/supplies"] = (await listSupplies()).filter(isLow).length;
    void ensureDailyBackup(); // runs in the background, once a day
    if (user.role === "owner") {
      // after(): runs once the page is sent, and cloud hosts wait for it to finish. At most every 15 min; off until set up.
      after(() => import("@/lib/automation").then((m) => m.runAutomaticMessages()).catch((e) => console.error("Automatic messages:", e)));
    }
  } catch {
    // Database down: the page itself shows the message.
  }
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  return (
    <div id="su-root" className={`su-root relative min-h-screen ${dark ? "su-dark" : ""}`}>
      <TopNav counts={counts} date={date} dark={dark} user={user} />
      <main className="mx-auto w-full min-w-0 max-w-7xl px-4 pb-24 pt-7 md:px-8 md:pt-10">{children}</main>
      {user.role === "owner" && <BroChat ready={assistantReady()} engine={assistantEngine()} />}
      <Toaster />
    </div>
  );
}
