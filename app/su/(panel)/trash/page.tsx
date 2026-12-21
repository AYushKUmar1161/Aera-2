import { RotateCcw } from "lucide-react";
import { restoreTrashAction, deleteForeverAction } from "@/app/su/actions";
import { requireSu } from "@/lib/auth";
import { listTrash } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { ActionButton } from "@/components/su/client";
import { DbError, Empty, PageHeader } from "@/components/su/ui";

export const dynamic = "force-dynamic";

export default async function TrashPage() {
  await requireSu("owner");
  try {
    const items = await listTrash();
    return (
      <>
        <PageHeader title="Trash" subtitle="Deleted bookings, blocks, expenses, invoices, reviews and repair jobs stay here for 30 days. Restore puts them back exactly as they were." />
        {items.length ? (
          <ul className="card divide-y divide-stone-100">
            {items.map((t) => {
              const left = Math.max(0, 30 - Math.floor((Date.now() - Date.parse(t.deletedAt)) / 86_400_000));
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-[220px] flex-1">
                    <p className="text-sm font-medium text-stone-900"><span className="mr-2 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">{t.kind}</span>{t.label}</p>
                    <p className="text-xs text-stone-500">Deleted {fmtDateTime(t.deletedAt)} · removed for good in {left} day{left === 1 ? "" : "s"}</p>
                  </div>
                  <ActionButton className="btn-ghost px-3 py-1.5 text-xs" label={<><RotateCcw className="h-3.5 w-3.5" aria-hidden /> Restore</>} pendingLabel="Restoring…" action={restoreTrashAction.bind(null, t.id)} />
                  <ActionButton className="btn-danger px-3 py-1.5 text-xs" label="Delete for good" confirm={`Delete "${t.label}" for good? This can't be undone.`} action={deleteForeverAction.bind(null, t.id)} />
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>The trash is empty.</Empty>
        )}
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Trash" /><DbError error={err} /></>);
  }
}
