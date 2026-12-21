import { requireSu } from "@/lib/auth";
import { getProperties, listMaintenance, propertyName } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { inr, plural } from "@/lib/format";
import { FilterSelect } from "@/components/su/client";
import { DbError, Empty, PageHeader } from "@/components/su/ui";
import { AddJob, JobActions } from "./MaintenanceClient";

export const dynamic = "force-dynamic";

const PRIORITY = {
  urgent: "bg-red-50 text-red-700",
  normal: "bg-stone-100 text-stone-700",
  low: "bg-sky-50 text-sky-800",
} as const;

export default async function MaintenancePage({ searchParams }: { searchParams: Promise<{ property?: string; show?: string }> }) {
  await requireSu("ops");
  const sp = await searchParams;
  try {
    const [properties, all] = await Promise.all([getProperties(), listMaintenance()]);
    const property = properties.some((p) => p.slug === sp.property) ? sp.property! : "all";
    const show = sp.show === "fixed" || sp.show === "all" ? sp.show : "open";
    const list = all.filter((m) => (property === "all" || m.propertySlug === property) && (show === "all" || m.status === show));
    const open = all.filter((m) => m.status === "open");
    const urgent = open.filter((m) => m.priority === "urgent").length;
    const spent = all.filter((m) => m.status === "fixed").reduce((s, m) => s + (m.cost || 0), 0);
    return (
      <>
        <PageHeader title="Maintenance" subtitle={`${plural(open.length, "open job")}${urgent ? ` · ${urgent} urgent` : ""} · ${inr(spent)} spent on repairs`}>
          <FilterSelect name="property" label="Property" value={property} options={[{ value: "all", label: "All properties" }, ...properties.map((p) => ({ value: p.slug, label: p.name }))]} />
          <FilterSelect name="show" label="Show" value={show} options={[{ value: "open", label: "Open" }, { value: "fixed", label: "Fixed" }, { value: "all", label: "All" }]} />
          <AddJob properties={properties.map((p) => ({ slug: p.slug, name: p.name }))} defaultProperty={property} />
        </PageHeader>

        {list.length ? (
          <ul className="space-y-2">
            {list.map((m) => (
              <li key={m.id} className={`card flex flex-wrap items-start gap-3 p-4 ${m.status === "fixed" ? "opacity-75" : ""}`}>
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`font-medium text-stone-900 ${m.status === "fixed" ? "line-through decoration-stone-300" : ""}`}>{m.title}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${PRIORITY[m.priority]}`}>{m.priority === "urgent" ? "Urgent" : m.priority === "low" ? "Low" : "Normal"}</span>
                    {m.status === "fixed" && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Fixed{m.cost ? ` · ${inr(m.cost)}` : ""}</span>}
                  </div>
                  <p className="text-xs text-stone-500">{propertyName(m.propertySlug)} · reported {fmtDate(m.createdAt.slice(0, 10))}{m.fixedAt ? ` · fixed ${fmtDate(m.fixedAt.slice(0, 10))}` : ""}</p>
                  {m.details && <p className="mt-1 text-sm text-stone-600">{m.details}</p>}
                </div>
                <JobActions id={m.id} status={m.status} title={m.title} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{show === "open" ? "Nothing to fix right now. Add a job when something breaks." : "No jobs here yet."}</Empty>
        )}
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Maintenance" /><DbError error={err} /></>);
  }
}
