import { compactInr, inr } from "@/lib/format";
import { monthLabel } from "@/lib/dates";

/** Ring chart: occupied, blocked, free. */
export function Donut({ parts, centre, sub }: { parts: { label: string; value: number; color: string }[]; centre: string; sub: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <svg viewBox="0 0 140 140" className="h-40 w-40 flex-shrink-0 -rotate-90" role="img" aria-label={`${centre} ${sub}`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="#f1e8da" strokeWidth="16" />
        {parts.map((p) => {
          const len = (p.value / total) * c;
          const el = (
            <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />
          );
          offset += len;
          return el;
        })}
        <g className="rotate-90" style={{ transformOrigin: "70px 70px" }}>
          <text x="70" y="68" textAnchor="middle" className="fill-stone-900 font-serif" fontSize="28" fontWeight="600">{centre}</text>
          <text x="70" y="88" textAnchor="middle" className="fill-stone-500" fontSize="11">{sub}</text>
        </g>
      </svg>
      <ul className="space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2 text-stone-600">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
            <span className="w-20">{p.label}</span>
            <span className="font-medium text-stone-900">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Monthly money chart: income area + expense line. */
export function TrendChart({ series }: { series: { month: string; revenue: number; expenses: number }[] }) {
  const W = 560;
  const H = 200;
  const pad = { l: 44, r: 24, t: 12, b: 26 };
  const max = Math.max(1, ...series.map((s) => Math.max(s.revenue, s.expenses)));
  const step = series.length > 1 ? (W - pad.l - pad.r) / (series.length - 1) : 0;
  const x = (i: number) => pad.l + i * step;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const line = (key: "revenue" | "expenses") => series.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s[key]).toFixed(1)}`).join(" ");
  const area = `${line("revenue")} L${x(series.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  if (!series.length) return null;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Income and expenses by month">
        <defs>
          <linearGradient id="rev" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2d6a4f" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2d6a4f" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#efe6d8" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" className="fill-stone-400">{compactInr(t)}</text>
          </g>
        ))}
        <path d={area} fill="url(#rev)" />
        <path d={line("revenue")} fill="none" stroke="#2d6a4f" strokeWidth="2.5" strokeLinejoin="round" />
        <path d={line("expenses")} fill="none" stroke="#c0784f" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        {series.map((s, i) => (
          <g key={s.month}>
            <circle cx={x(i)} cy={y(s.revenue)} r="3" fill="#2d6a4f">
              <title>{`${monthLabel(s.month)}: income ${inr(s.revenue)}, expenses ${inr(s.expenses)}`}</title>
            </circle>
            {(series.length <= 12 || i % 2 === 0) && (
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" className="fill-stone-400">{monthLabel(s.month)}</text>
            )}
          </g>
        ))}
      </svg>
      <div className="mt-2 flex gap-4 text-xs text-stone-500">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-brand" /> Income</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-[#c0784f]" /> Expenses</span>
      </div>
    </div>
  );
}

/** Horizontal bars with labels and money values. */
export function Bars({ rows, color = "#2d6a4f", money = true }: { rows: { label: string; value: number; note?: string }[]; color?: string; money?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate text-stone-700">{r.label}</span>
            <span className="flex-shrink-0 font-medium text-stone-900">
              {money ? inr(r.value) : r.value}
              {r.note && <span className="ml-1 text-xs font-normal text-stone-400">{r.note}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-stone-100">
            <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
