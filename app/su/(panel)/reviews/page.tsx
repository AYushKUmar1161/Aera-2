import { Star } from "lucide-react";
import { requireSu } from "@/lib/auth";
import { listReviews, propertyName } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { deleteReviewAction, setReviewStatusAction } from "@/app/su/actions";
import { ActionButton } from "@/components/su/client";
import { Badge, DbError, Empty, PageHeader } from "@/components/su/ui";
import type { Review } from "@/lib/types";

export const dynamic = "force-dynamic";

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`h-4 w-4 ${i <= n ? "fill-amber-400 text-amber-400" : "text-stone-200"}`} aria-hidden />)}
    </span>
  );
}

function Item({ r }: { r: Review }) {
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-stone-900">{r.name}</p>
            <Stars n={r.rating} />
            {r.propertySlug && <span className="text-xs text-stone-500">{propertyName(r.propertySlug)}</span>}
            {r.status === "approved" && <Badge tone="green">Published</Badge>}
            {r.status === "hidden" && <Badge>Hidden</Badge>}
          </div>
          <p className="mt-2 whitespace-pre-line text-sm text-stone-700">{r.text}</p>
          <p className="mt-1 text-xs text-stone-400">{fmtDateTime(r.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.status !== "approved" && <ActionButton className="btn-primary" label="Publish" action={setReviewStatusAction.bind(null, r.id, "approved")} />}
          {r.status !== "hidden" && <ActionButton label="Hide" action={setReviewStatusAction.bind(null, r.id, "hidden")} />}
          <ActionButton className="btn-danger" label="Delete" confirm={`Move ${r.name}'s review to the trash?`} action={deleteReviewAction.bind(null, r.id)} />
        </div>
      </div>
    </li>
  );
}

export default async function ReviewsPage() {
  await requireSu();
  try {
    const all = await listReviews();
    const pending = all.filter((r) => r.status === "pending");
    const rest = all.filter((r) => r.status !== "pending");
    const published = all.filter((r) => r.status === "approved");
    const avg = published.length ? published.reduce((s, r) => s + r.rating, 0) / published.length : 0;
    return (
      <>
        <PageHeader title="Reviews" subtitle={`Guests' reviews from the website appear on the site only after you publish them.${published.length ? ` Published: ${published.length}, average ${avg.toFixed(1)}★.` : ""}`} />
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-400">Waiting ({pending.length})</h2>
        {pending.length ? <ul className="space-y-3">{pending.map((r) => <Item key={r.id} r={r} />)}</ul> : <Empty>No reviews waiting.</Empty>}
        {rest.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-stone-400">Published and hidden</h2>
            <ul className="space-y-3">{rest.map((r) => <Item key={r.id} r={r} />)}</ul>
          </>
        )}
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Reviews" /><DbError error={err} /></>);
  }
}
