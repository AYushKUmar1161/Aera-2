import { requireSu } from "@/lib/auth";
import { getProperties, isLow, listSupplies } from "@/lib/data";
import { FilterSelect } from "@/components/su/client";
import { DbError, Empty, PageHeader, Section } from "@/components/su/ui";
import { AddSupplyButton, StandardListButton, SupplyRow } from "./SupplyClient";

export const dynamic = "force-dynamic";

export default async function SuppliesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireSu("ops");
  const { show = "all" } = await searchParams;
  try {
    const [properties, supplies] = await Promise.all([getProperties(), listSupplies()]);
    const places = [...properties.filter((p) => p.active).map((p) => ({ slug: p.slug, name: p.name })), { slug: "general", name: "Store room" }];
    const low = supplies.filter(isLow);
    const list = show === "low" ? low : supplies;
    return (
      <>
        <PageHeader title="Supplies" subtitle={`${supplies.length} item${supplies.length === 1 ? "" : "s"} · ${low.length ? `${low.length} running low` : "nothing running low"}`}>
          <FilterSelect name="show" label="Show" value={show} options={[{ value: "all", label: "All items" }, { value: "low", label: "Running low" }]} />
          <AddSupplyButton places={places} />
        </PageHeader>
        {supplies.length === 0 && (
          <div className="card mb-6 p-6 text-sm text-stone-600">
            <p className="font-serif text-xl text-stone-900">Start with the usual list</p>
            <p className="mt-1">Adds toilet paper, toiletries, towels, bedsheets, water, tea, garbage bags, cleaner and a spare gas cylinder, each with a sensible &quot;running low&quot; level. You can change or delete any of them.</p>
            <div className="mt-3 flex flex-wrap gap-2">{places.map((p) => <StandardListButton key={p.slug} slug={p.slug} name={p.name} />)}</div>
          </div>
        )}
        <div className="grid gap-5 lg:grid-cols-2">
          {places.map((p) => {
            const items = list.filter((s) => s.propertySlug === p.slug);
            if (!items.length && (show === "low" || supplies.length === 0)) return null;
            return (
              <Section key={p.slug} title={p.name} className="min-w-0" action={<StandardListButton slug={p.slug} name={p.name} small />}>
                {items.length ? (
                  <ul className="divide-y divide-stone-100">
                    {items.map((s) => <SupplyRow key={s.id} s={{ id: s.id, name: s.name, unit: s.unit, quantity: s.quantity, minQuantity: s.minQuantity, low: isLow(s), updatedBy: s.updatedBy ?? "" }} />)}
                  </ul>
                ) : (
                  <Empty>No items here yet.</Empty>
                )}
              </Section>
            );
          })}
        </div>
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Supplies" />
        <DbError error={err} />
      </>
    );
  }
}
