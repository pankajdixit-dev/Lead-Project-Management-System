const DEFAULT_COLORS = [
  '#0ea5e9', // sky-500
  '#6366f1', // indigo-500
  '#f59e0b', // amber-500
  '#10b981', // emerald-500
  '#f43f5e', // rose-500
  '#64748b', // slate-500
  '#8b5cf6', // violet-500
];

export default function DistributionChart({
  title,
  subtitle,
  items = [],
  variant = 'bar',
  colorMap = {},
}) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const maxCount = Math.max(1, ...items.map((item) => item.count));

  const getColor = (label, idx) =>
    colorMap[label] || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];

  // SVG Donut geometry
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>

      {total === 0 ? (
        <div className="flex flex-1 items-center justify-center py-10 text-center">
          <p className="text-sm text-slate-400">No records yet to display.</p>
        </div>
      ) : variant === 'donut' ? (
        <div className="flex flex-col sm:flex-row items-center gap-6 flex-1">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke="#f1f5f9"
                strokeWidth="18"
              />
              {items.map((item, idx) => {
                if (item.count === 0) return null;
                const segmentLength = (item.count / total) * circumference;
                const dashArray = `${segmentLength} ${circumference - segmentLength}`;
                const dashOffset = -accumulatedOffset;
                accumulatedOffset += segmentLength;

                return (
                  <circle
                    key={item.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={getColor(item.label, idx)}
                    strokeWidth="18"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold text-slate-900 tabular-nums">{total}</span>
              <span className="text-[11px] text-slate-500">Total</span>
            </div>
          </div>

          <ul className="w-full space-y-2">
            {items.map((item, idx) => {
              const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
              return (
                <li key={item.label} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: getColor(item.label, idx) }}
                    />
                    <span className="truncate text-slate-700 font-medium">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-semibold text-slate-900">{item.count}</span>
                    <span className="w-9 text-right text-slate-400">{pct}%</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="space-y-3 flex-1">
          {items.map((item, idx) => {
            const widthPct = item.count > 0 ? Math.max(4, Math.round((item.count / maxCount) * 100)) : 0;
            const sharePct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <span className="text-slate-500 tabular-nums">
                    <strong className="text-slate-900">{item.count}</strong> ({sharePct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: getColor(item.label, idx),
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
