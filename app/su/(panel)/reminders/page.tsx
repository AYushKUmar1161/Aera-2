import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getProperties } from "@/lib/data";
import { remindersFor, taskView } from "@/lib/reminders";
import { DbError, Empty, PageHeader, Section } from "@/components/su/ui";
import { AddTaskButton, TaskList } from "./TaskClient";

export const dynamic = "force-dynamic";

export default async function RemindersPage() {
  const user = await requireSu("ops");
  try {
    const [r, properties] = await Promise.all([remindersFor(user), getProperties()]);
    const props = properties.map((p) => ({ slug: p.slug, name: p.name }));
    return (
      <>
        <PageHeader title="Reminders" subtitle={`${r.count ? `${r.count} need attention` : "Nothing due"} · ${r.upcoming.length} coming up`}>
          <AddTaskButton properties={props} role={user.role} />
        </PageHeader>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="min-w-0 space-y-5 lg:col-span-2">
            <Section title="Due now">
              {r.overdue.length + r.today.length ? (
                <TaskList tasks={[...r.overdue, ...r.today].map(taskView)} today />
              ) : (
                <Empty>Nothing due today.</Empty>
              )}
            </Section>
            <Section title="Coming up">
              {r.upcoming.length ? <TaskList tasks={r.upcoming.map(taskView)} /> : <Empty>No later reminders.</Empty>}
            </Section>
            {r.done.length > 0 && (
              <Section title="Done recently">
                <TaskList tasks={r.done.map(taskView)} />
              </Section>
            )}
          </div>
          <Section title="Worked out for you" className="min-w-0 h-fit">
            {r.auto.length ? (
              <ul className="space-y-2">
                {r.auto.map((a) => (
                  <li key={a.key}>
                    <Link href={a.href} className="flex items-start gap-3 rounded-xl bg-stone-50 px-3 py-2 hover:bg-stone-100">
                      <AlertTriangle className={`mt-0.5 h-4 w-4 flex-shrink-0 ${a.tone === "red" ? "text-red-700" : a.tone === "amber" ? "text-amber-700" : "text-sky-700"}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-stone-900">{a.title}</span>
                        <span className="block truncate text-xs text-stone-500">{a.detail}</span>
                      </span>
                      <ArrowRight className="mt-1 h-3.5 w-3.5 text-stone-400" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing: no deposits to return, no Form C to file and no supplies running low.</Empty>
            )}
          </Section>
        </div>
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Reminders" />
        <DbError error={err} />
      </>
    );
  }
}
