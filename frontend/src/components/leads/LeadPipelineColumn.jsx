import { formatCurrency } from '../../utils/formatters';
import PipelineLeadCard from './PipelineLeadCard';

const COLUMN_ACCENTS = {
  New: {
    dot: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  Contacted: {
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  'Follow-up': {
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  Converted: {
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  Lost: {
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export default function LeadPipelineColumn({
  status,
  leads,
  canEdit = true,
  isDragOver = false,
  draggingLeadId = null,
  updatingLeadId = null,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragStart,
  onDragEnd,
  onStatusSelect,
}) {
  const accent = COLUMN_ACCENTS[status] || {
    dot: 'bg-slate-400',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const totalBudget = leads.reduce(
    (sum, lead) => sum + (Number(lead.estimatedBudget) || 0),
    0
  );

  return (
    <div
      onDragOver={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOver(status);
      }}
      onDragLeave={(e) => {
        if (!canEdit) return;
        if (!e.currentTarget.contains(e.relatedTarget)) {
          onDragLeave(status);
        }
      }}
      onDrop={(e) => {
        if (!canEdit) return;
        onDrop(e, status);
      }}
      className={`flex flex-col rounded-xl border p-3 transition-colors w-[280px] sm:w-[290px] xl:flex-1 xl:min-w-[235px] shrink-0 min-h-[460px] ${
        isDragOver && canEdit
          ? 'border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-500/20'
          : 'border-slate-200 bg-slate-100/70'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${accent.dot}`} />
          <h3 className="text-sm font-semibold text-slate-900 truncate">{status}</h3>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${accent.badge}`}
          >
            {leads.length}
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
          {formatCurrency(totalBudget)}
        </span>
      </div>

      <div className="flex-1 space-y-2.5">
        {leads.length === 0 ? (
          <div
            className={`flex h-28 items-center justify-center rounded-lg border border-dashed text-xs ${
              isDragOver
                ? 'border-indigo-300 bg-indigo-50/70 text-indigo-700 font-medium'
                : 'border-slate-300/80 bg-white/50 text-slate-400'
            }`}
          >
            {isDragOver ? `Drop to move to ${status}` : 'No leads in this stage'}
          </div>
        ) : (
          leads.map((lead) => (
            <PipelineLeadCard
              key={lead.id}
              lead={lead}
              canEdit={canEdit}
              isDragging={draggingLeadId === lead.id}
              isUpdating={updatingLeadId === lead.id}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onStatusSelect={onStatusSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}
