import { requireSu } from "@/lib/auth";
import { getBusiness, listBookings, propertyName } from "@/lib/data";
import { addDays, fmtDate, today } from "@/lib/dates";
import { DbError, PageHeader } from "@/components/su/ui";
import InvoiceForm from "./InvoiceForm";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  await requireSu("money");
  const sp = await searchParams;
  try {
    const [business, bookings] = await Promise.all([getBusiness(), listBookings()]);
    const t = today();
    const recent = bookings
      .filter((b) => b.checkOut >= addDays(t, -120))
      .sort((a, b) => b.checkIn.localeCompare(a.checkIn))
      .slice(0, 60)
      .map((b) => ({
        id: b.id,
        label: `${b.guestName} · ${propertyName(b.propertySlug)} · ${fmtDate(b.checkIn, false)}–${fmtDate(b.checkOut, false)}`,
        name: b.guestName,
        phone: b.phone,
        email: b.email,
        line: `Stay at ${propertyName(b.propertySlug)}, ${fmtDate(b.checkIn)} to ${fmtDate(b.checkOut)} (${b.guests} guest${b.guests === 1 ? "" : "s"})`,
        nights: b.nights,
        rate: b.nights ? Math.round((b.amount / b.nights) * 100) / 100 : b.amount,
        paid: b.amountPaid,
      }));
    return (
      <>
        <PageHeader title="New invoice" subtitle={`Next number: ${business.invoicePrefix}${String(business.nextInvoiceNumber).padStart(4, "0")}`} />
        <InvoiceForm bookings={recent} defaultGst={business.defaultGst} today={t} preselect={sp.booking} />
      </>
    );
  } catch (err) {
    return (<><PageHeader title="New invoice" /><DbError error={err} /></>);
  }
}
