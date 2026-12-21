import { CalendarCheck, FileText, Inbox, IndianRupee, Layers, Lock, LogIn, RefreshCw, Settings, Star, UserRound, BedDouble, Wrench, Trash2, HardDrive, UserCog, ListTodo, Package, BookUser, MessageSquare } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { listActivity } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { FilterSelect } from "@/components/su/client";
import { DbError, Empty, PageHeader } from "@/components/su/ui";

export const dynamic = "force-dynamic";

const TYPES = {
  booking: { label: "Bookings", icon: CalendarCheck, tone: "bg-brand-soft text-brand" },
  block: { label: "Blocked dates", icon: Lock, tone: "bg-rose-50 text-rose-700" },
  request: { label: "Website requests", icon: Inbox, tone: "bg-sky-50 text-sky-700" },
  expense: { label: "Expenses", icon: Layers, tone: "bg-amber-50 text-amber-700" },
  income: { label: "Other income", icon: IndianRupee, tone: "bg-emerald-50 text-emerald-700" },
  invoice: { label: "Invoices", icon: FileText, tone: "bg-violet-50 text-violet-700" },
  review: { label: "Reviews", icon: Star, tone: "bg-yellow-50 text-yellow-700" },
  settings: { label: "Settings", icon: Settings, tone: "bg-stone-100 text-stone-600" },
  sync: { label: "Calendar sync", icon: RefreshCw, tone: "bg-pink-50 text-pink-700" },
  login: { label: "Logins", icon: LogIn, tone: "bg-stone-100 text-stone-600" },
  guest: { label: "Guest notes", icon: UserRound, tone: "bg-violet-50 text-violet-700" },
  housekeeping: { label: "Housekeeping", icon: BedDouble, tone: "bg-sky-50 text-sky-700" },
  maintenance: { label: "Maintenance", icon: Wrench, tone: "bg-amber-50 text-amber-700" },
  trash: { label: "Trash", icon: Trash2, tone: "bg-red-50 text-red-700" },
  backup: { label: "Backups", icon: HardDrive, tone: "bg-stone-100 text-stone-600" },
  staff: { label: "Staff logins", icon: UserCog, tone: "bg-stone-100 text-stone-600" },
  task: { label: "Reminders", icon: ListTodo, tone: "bg-sky-50 text-sky-700" },
  supply: { label: "Supplies", icon: Package, tone: "bg-amber-50 text-amber-700" },
  register: { label: "Guest register", icon: BookUser, tone: "bg-violet-50 text-violet-700" },
  message: { label: "Messages and payment links", icon: MessageSquare, tone: "bg-emerald-50 text-emerald-700" },
} as const;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  await requireSu("owner");
  const { type } = await searchParams;
  const filter = type && type in TYPES ? type : "";
  try {
    const items = await listActivity(300, filter || undefined);
    let lastDay = "";
    return (
      <>
        <PageHeader title="Recent Activity" subtitle="Everything done in the dashboard and on the website, newest first.">
          <FilterSelect name="type" label="Type" value={filter || "all"} options={[{ value: "all", label: "Everything" }, ...Object.entries(TYPES).map(([k, v]) => ({ value: k, label: v.label }))]} />
        </PageHeader>
        {items.length ? (
          <ol className="card divide-y divide-stone-50 p-2">
            {items.map((a) => {
              const t = TYPES[a.type as keyof typeof TYPES] ?? TYPES.settings;
              const Icon = t.icon;
              const day = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(a.at));
              const header = day !== lastDay ? day : null;
              lastDay = day;
              return (
                <li key={a.id}>
                  {header && <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-stone-400">{header}</p>}
                  <div className="flex items-start gap-3 px-3 py-2.5">
                    <span className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${t.tone}`}><Icon className="h-4 w-4" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-stone-900">{a.action}</p>
                      <p className="text-sm text-stone-500">{a.detail}</p>
                      {a.by && <p className="text-[11px] text-stone-400">by {a.by}</p>}
                    </div>
                    <time className="flex-shrink-0 text-xs text-stone-400" dateTime={a.at}>{fmtDateTime(a.at).split(", ").pop()}</time>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <Empty>No activity yet.</Empty>
        )}
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Recent Activity" /><DbError error={err} /></>);
  }
}
