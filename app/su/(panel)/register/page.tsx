import { Download } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { getProperties, listBookings, propertyName } from "@/lib/data";
import { fmtDate, PERIODS, periodRange } from "@/lib/dates";
import { formCPending, isForeign } from "@/lib/checkin";
import { formCFields, REGISTER_HEADER, registerRow, registerStays } from "@/lib/register";
import { FilterSelect } from "@/components/su/client";
import { Badge, DbError, Empty, PageHeader, Section } from "@/components/su/ui";
import { PrintButton } from "../invoices/[id]/PrintButton";
import { FormCCard } from "./FormCCard";

export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ period?: string; property?: string }> }) {
  await requireSu("front");
  const sp = await searchParams;
  const range = periodRange(sp.period ?? "this-month");
  const property = sp.property ?? "all";
  try {
    const [properties, bookings] = await Promise.all([getProperties(), listBookings()]);
    const stays = registerStays(bookings, range.from, range.to).filter((b) => property === "all" || b.propertySlug === property);
    const pending = bookings.filter(formCPending).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    const missingId = stays.filter((b) => !b.checkinInfo?.idNumber);
    return (
      <>
        <PageHeader title="Guest register" subtitle={`${range.label} · everyone who stayed, with their ID, for police verification`}>
          <span className="no-print contents">
            <FilterSelect name="property" label="Property" value={property} options={[{ value: "all", label: "All properties" }, ...properties.map((p) => ({ value: p.slug, label: p.name }))]} />
            <FilterSelect name="period" label="Period" value={range.key} options={PERIODS.map((p) => ({ value: p.key, label: p.label }))} />
            <a className="btn-ghost" href={`/api/su/csv?type=register&period=${range.key}`}><Download className="h-4 w-4" aria-hidden /> Spreadsheet</a>
            <PrintButton />
          </span>
        </PageHeader>

        {pending.length > 0 && (
          <Section title={`Form C to file (${pending.length})`} className="no-print mb-6">
            <p className="mb-4 text-sm text-stone-500">
              Foreign guests must be reported on the FRRO website (Form C) within 24 hours of arrival. Copy each line into the form on{" "}
              <a className="font-medium text-clay hover:underline" href="https://indianfrro.gov.in/frro/FormC" target="_blank" rel="noreferrer">indianfrro.gov.in</a>, then enter the application number here.
            </p>
            <div className="grid gap-4 lg:grid-cols-2">
              {pending.map((b) => (
                <FormCCard key={b.id} id={b.id} title={`${b.guestName} · ${propertyName(b.propertySlug)}`} sub={`${fmtDate(b.checkIn)} → ${fmtDate(b.checkOut)}`} fields={formCFields(b, propertyName)} />
              ))}
            </div>
          </Section>
        )}

        {missingId.length > 0 && (
          <p className="no-print mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {missingId.length} stay{missingId.length === 1 ? " has" : "s have"} no ID number yet: {missingId.map((b) => b.guestName).join(", ")}. Add it from the booking's Check-in details on the Calendar.
          </p>
        )}

        <section className="card min-w-0 p-5 md:p-6">
          <h2 className="mb-1 hidden font-serif text-2xl font-semibold print:block">AeraLiving · Guest register · {range.label}</h2>
          {stays.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-xs">
                <thead className="text-stone-500">
                  <tr>{REGISTER_HEADER.map((h) => <th key={h} className="border-b border-stone-200 px-2 py-2 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {stays.map((b, i) => (
                    <tr key={b.id} className="align-top">
                      {registerRow(b, i, propertyName).map((v, j) => (
                        <td key={j} className={`px-2 py-2 ${j === 1 ? "font-medium text-stone-900" : "text-stone-600"}`}>
                          {j === 18 && v === "NOT FILED" ? <Badge tone="red">Not filed</Badge> : String(v)}
                          {j === 2 && isForeign(b.checkinInfo) ? <span className="ml-1"><Badge tone="amber">Foreign</Badge></span> : null}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No checked-in guests in this period. Guests appear here once you press Check in on their booking.</Empty>
          )}
        </section>
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Guest register" />
        <DbError error={err} />
      </>
    );
  }
}
