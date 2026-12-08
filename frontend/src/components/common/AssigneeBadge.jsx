import { UserCheck } from 'lucide-react';

export default function AssigneeBadge({ assignedTo, compact = false }) {
  if (!assignedTo) {
    return (
      <span
        className={`inline-flex items-center rounded-md border border-slate-200 bg-slate-50 font-medium text-slate-500 ${
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'
        }`}
      >
        Unassigned
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border font-medium ${
        assignedTo.isActive === false
          ? 'border-amber-200 bg-amber-50 text-amber-800'
          : 'border-indigo-200 bg-indigo-50 text-indigo-700'
      } ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'}`}
      title={assignedTo.designation ? `${assignedTo.name} · ${assignedTo.designation}` : assignedTo.name}
    >
      <UserCheck className={compact ? 'h-2.5 w-2.5 shrink-0' : 'h-3 w-3 shrink-0'} />
      <span className="truncate max-w-[130px]">{assignedTo.name}</span>
      {assignedTo.isActive === false && <span className="text-[10px] opacity-80">(Inactive)</span>}
    </span>
  );
}
