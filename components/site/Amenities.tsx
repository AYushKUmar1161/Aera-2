import { Check, X } from "lucide-react";
import type { PropertyAmenitySection } from "@/content/siteContent";

function Section({ section }: { section: PropertyAmenitySection }) {
  return (
    <div>
      <h3 className="font-medium text-brand-ink">{section.title}</h3>
      <ul className="mt-3 space-y-2.5">
        {section.items.map((item) => (
          <li key={item.name} className="flex gap-3 text-sm">
            {item.unavailable ? (
              <X size={18} aria-hidden className="mt-0.5 shrink-0 text-gray-400" />
            ) : (
              <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-brand" />
            )}
            <span>
              <span className={item.unavailable ? "text-gray-400 line-through" : "text-gray-800"}>
                {item.name}
                {item.unavailable && <span className="sr-only"> (not available)</span>}
              </span>
              {item.note && <span className="block text-xs text-gray-500">{item.note}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Detailed amenities; the first sections are shown, the rest open with a native disclosure. */
export default function Amenities({ sections, visible = 4 }: { sections: PropertyAmenitySection[]; visible?: number }) {
  const first = sections.slice(0, visible);
  const rest = sections.slice(visible);
  const restCount = rest.reduce((n, s) => n + s.items.length, 0);
  return (
    <div>
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
        {first.map((s) => (
          <Section key={s.title} section={s} />
        ))}
      </div>
      {rest.length > 0 && (
        <details className="group mt-8">
          <summary className="inline-flex cursor-pointer list-none items-center rounded-full border border-gray-300 px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-white [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show {restCount} more amenities</span>
            <span className="hidden group-open:inline">Show fewer amenities</span>
          </summary>
          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">
            {rest.map((s) => (
              <Section key={s.title} section={s} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
