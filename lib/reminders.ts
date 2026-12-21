import { can, type User } from "./access";
import { formCPending } from "./checkin";
import { isLow, listBookings, listSupplies, listTasks, propertyName, taskVisibleTo } from "./data";
import { addDays, fmtDate, today } from "./dates";
import type { Task } from "./types";

export type AutoReminder = { key: string; title: string; detail: string; href: string; tone: "red" | "amber" | "blue" };

/** Reminders the dashboard works out by itself, plus the person's own to-dos. */
export async function remindersFor(user: User) {
  const t = today();
  const [tasks, bookings, supplies] = await Promise.all([listTasks(), can(user, "front") ? listBookings() : Promise.resolve([]), listSupplies()]);
  const mine = tasks.filter((x) => taskVisibleTo(x, user.role));
  const open = mine.filter((x) => !x.done);
  const auto: AutoReminder[] = [];
  if (can(user, "front")) {
    for (const b of bookings.filter(formCPending)) {
      const late = b.checkIn < addDays(t, 0);
      auto.push({ key: "fc" + b.id, title: `File Form C for ${b.guestName}`, detail: `${propertyName(b.propertySlug)} · foreign guest · due within 24 hours of arrival`, href: "/su/register", tone: late ? "red" : "amber" });
    }
    for (const b of bookings.filter((x) => (x.depositHeld ?? 0) > 0 && x.checkOut <= t)) {
      auto.push({ key: "dep" + b.id, title: `Return ₹${(b.depositHeld ?? 0).toLocaleString("en-IN")} deposit to ${b.guestName}`, detail: `${propertyName(b.propertySlug)} · left ${fmtDate(b.checkOut, false)}`, href: "/su/calendar?day=" + b.checkOut, tone: "amber" });
    }
  }
  const low = supplies.filter(isLow);
  if (low.length) auto.push({ key: "sup", title: `${low.length} suppl${low.length === 1 ? "y is" : "ies are"} running low`, detail: low.slice(0, 4).map((s) => s.name).join(", ") + (low.length > 4 ? "…" : ""), href: "/su/supplies", tone: "blue" });
  const dueNow = open.filter((x) => x.due <= t);
  return {
    overdue: open.filter((x) => x.due < t),
    today: open.filter((x) => x.due === t),
    upcoming: open.filter((x) => x.due > t),
    done: mine.filter((x) => x.done).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")).slice(0, 15),
    dueNow,
    auto,
    count: dueNow.length + auto.length,
  };
}

export type TaskView = Pick<Task, "id" | "title" | "due" | "propertySlug" | "forRole" | "notes" | "done" | "doneBy" | "createdBy"> & { property: string };

export function taskView(x: Task): TaskView {
  return { id: x.id, title: x.title, due: x.due, propertySlug: x.propertySlug, forRole: x.forRole, notes: x.notes, done: x.done, doneBy: x.doneBy, createdBy: x.createdBy, property: x.propertySlug ? propertyName(x.propertySlug) : "" };
}
