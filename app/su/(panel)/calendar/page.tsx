import { requireSu } from "@/lib/auth";
import { getBusiness, getProperties, getTemplates, listBlocks, listBookings, listGuestProfiles } from "@/lib/data";
import { guestKey } from "@/lib/guests";
import { PROPERTY_DATA } from "@/content/siteContent";
import { addDays, monthStart, nextMonthStart, today } from "@/lib/dates";
import { CalendarButtons } from "@/components/su/BookingForms";
import { toOptions } from "@/lib/options";
import { DbError, PageHeader } from "@/components/su/ui";
import CalendarView from "./CalendarView";

export const dynamic = "force-dynamic";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string; property?: string; view?: string; day?: string }> }) {
  await requireSu();
  const sp = await searchParams;
  const t = today();
  const m = /^(\d{4})-(\d{2})$/.exec(sp.month ?? "");
  const year = m ? Number(m[1]) : Number(t.slice(0, 4));
  const month = m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? Number(m[2]) : Number(t.slice(5, 7));
  const view = sp.view === "month" ? "month" : "timeline";
  try {
    const properties = await getProperties();
    const property = properties.some((p) => p.slug === sp.property) ? sp.property! : "all";
    // The month grid shows up to 6 weeks: load a little before and after the month.
    const from = addDays(monthStart(year, month), -7);
    const to = addDays(nextMonthStart(year, month), 14);
    const [bookings, blocks, allBookings, profiles, templates, business] = await Promise.all([
      listBookings({ property, from, to }),
      listBlocks({ property, from, to }),
      listBookings(),
      listGuestProfiles(),
      getTemplates(),
      getBusiness(),
    ]);
    const options = toOptions(properties);
    // Per guest: blacklist, notes and how many stays they have had (for the "repeat guest" tag).
    const stays = new Map<string, number>();
    for (const b of allBookings) stays.set(guestKey(b.phone, b.email, b.guestName), (stays.get(guestKey(b.phone, b.email, b.guestName)) ?? 0) + 1);
    const guests: Record<string, { stays: number; blacklisted: boolean; reason: string; notes: string }> = {};
    for (const b of bookings) {
      const k = guestKey(b.phone, b.email, b.guestName);
      const g = profiles.get(k);
      guests[b.id] = { stays: stays.get(k) ?? 1, blacklisted: Boolean(g?.blacklisted), reason: g?.reason ?? "", notes: g?.notes ?? "" };
    }
    const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const messaging = {
      templates,
      business: business.name,
      phone: business.phone || process.env.NEXT_PUBLIC_WHATSAPP || "",
      reviewLink: `${site}/reviews`,
      maps: Object.fromEntries(Object.entries(PROPERTY_DATA).map(([slug, d]) => [slug, d.map?.link ?? ""])),
    };
    return (
      <>
        <PageHeader title="Calendar" subtitle="Bookings, availability and blocked dates">
          <CalendarButtons properties={options} defaults={{ propertySlug: property }} />
        </PageHeader>
        <CalendarView
          year={year}
          month={month}
          view={view}
          property={property}
          today={t}
          initialDay={sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : t.startsWith(`${year}-${String(month).padStart(2, "0")}`) ? t : monthStart(year, month)}
          properties={properties.map(({ slug, name, active }) => ({ slug, name, active }))}
          options={options}
          bookings={bookings}
          blocks={blocks}
          guests={guests}
          messaging={messaging}
        />
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Calendar" />
        <DbError error={err} />
      </>
    );
  }
}
