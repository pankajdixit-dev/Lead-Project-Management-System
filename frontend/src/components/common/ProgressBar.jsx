export default function ProgressBar({ value = 0, showLabel = true }) {
  const clamped = Math.min(100, Math.max(0, Number(value) || 0));
  const barColor =
    clamped === 100
      ? 'bg-emerald-500'
      : clamped >= 50
        ? 'bg-indigo-600'
        : 'bg-slate-700';

  return (
    <div className="flex items-center gap-2.5 min-w-[110px]">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-200 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums">
          {clamped}%
        </span>
      )}
    </div>
  );
}
