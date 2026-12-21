import type { LucideIcon } from "lucide-react";
import type { BookingStatus } from "@/lib/types";

import { PageEyebrow } from "@/components/su/client";

export function PageHeader({ title, subtitle, children, eyebrow }: { title: string; subtitle?: string; children?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-7 flex flex-col gap-4 border-b border-stone-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="su-eyebrow mb-1.5">{eyebrow}</p> : <PageEyebrow />}
        <h1 className="font-serif text-4xl font-semibold leading-[1.05] tracking-tight text-stone-900 md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-stone-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 lg:justify-end">{children}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = "green" }: { label: string; value: string; hint?: string; icon: LucideIcon; tone?: "green" | "amber" | "red" | "blue" | "gray" }) {
  const tones = {
    green: "text-brand",
    amber: "text-clay",
    red: "text-red-700",
    blue: "text-sky-700",
    gray: "text-stone-500",
  };
  return (
    <div className="card relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-stone-500">{label}</p>
        <Icon className={`h-4 w-4 flex-shrink-0 ${tones[tone]}`} aria-hidden />
      </div>
      <p className={`mt-3 truncate font-serif text-[2rem] font-semibold leading-none ${tone === "red" ? "text-red-700" : "text-stone-900"}`}>{value}</p>
      {hint && <p className="mt-2 truncate text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

export function Section({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 md:p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-serif text-2xl font-semibold leading-tight text-stone-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-stone-200 px-4 py-7 text-center font-serif text-base italic text-stone-500">{children}</p>;
}

export const STATUS_STYLE: Record<BookingStatus | "blocked" | "airbnb", { dot: string; chip: string; label: string }> = {
  tentative: { dot: "bg-amber-400", chip: "bg-amber-50 text-amber-800 ring-amber-200", label: "Tentative" },
  confirmed: { dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-800 ring-emerald-200", label: "Confirmed" },
  checked_in: { dot: "bg-sky-500", chip: "bg-sky-50 text-sky-800 ring-sky-200", label: "Checked-in" },
  checked_out: { dot: "bg-stone-400", chip: "bg-stone-100 text-stone-700 ring-stone-200", label: "Checked-out" },
  cancelled: { dot: "bg-red-400", chip: "bg-red-50 text-red-700 ring-red-200", label: "Cancelled" },
  blocked: { dot: "bg-rose-400", chip: "bg-rose-50 text-rose-700 ring-rose-200", label: "Blocked" },
  airbnb: { dot: "bg-pink-500", chip: "bg-pink-50 text-pink-700 ring-pink-200", label: "Airbnb / Booking.com" },
};

export function StatusBadge({ status }: { status: keyof typeof STATUS_STYLE }) {
  const s = STATUS_STYLE[status];
  return <span className={`inline-flex flex-shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${s.chip}`}>{s.label}</span>;
}

export function Badge({ children, tone = "gray" }: { children: React.ReactNode; tone?: "gray" | "green" | "amber" | "red" | "blue" }) {
  const tones = {
    gray: "bg-stone-100 text-stone-700",
    green: "bg-emerald-50 text-emerald-800",
    amber: "bg-amber-50 text-amber-800",
    red: "bg-red-50 text-red-700",
    blue: "bg-sky-50 text-sky-800",
  };
  return <span className={`inline-flex flex-shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function DbError({ error }: { error: unknown }) {
  return (
    <div className="card border-red-100 bg-red-50/60 p-5 text-sm text-red-800">
      <p className="font-semibold">The database could not be reached.</p>
      <p className="mt-1">Start it with <code>local-db\start-database.cmd</code> (or the start file), then reload this page.</p>
      <p className="mt-2 text-xs text-red-600">{error instanceof Error ? error.message : String(error)}</p>
    </div>
  );
}
