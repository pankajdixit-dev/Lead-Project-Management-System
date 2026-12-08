import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  FolderCheck,
  GripVertical,
  IndianRupee,
  Loader2,
  Phone,
} from 'lucide-react';
import AssigneeBadge from '../common/AssigneeBadge';
import {
  LEAD_STATUSES,
  formatCurrency,
  formatDate,
  formatLeadCode,
  formatProjectCode,
} from '../../utils/formatters';

export default function PipelineLeadCard({
  lead,
  canEdit = true,
  isDragging = false,
  isUpdating = false,
  onDragStart,
  onDragEnd,
  onStatusSelect,
}) {
  return (
    <div
      draggable={canEdit && !isUpdating}
      onDragStart={(e) => canEdit && onDragStart(e, lead)}
      onDragEnd={onDragEnd}
      className={`group rounded-lg border bg-white p-3.5 shadow-2xs transition-all ${
        isDragging
          ? 'opacity-50 border-indigo-400 ring-2 ring-indigo-500/20'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-xs'
      } ${
        isUpdating
          ? 'opacity-75 cursor-wait'
          : canEdit
            ? 'cursor-grab active:cursor-grabbing'
            : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {canEdit && (
            <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-slate-600" />
          )}
          <span className="text-[11px] font-mono font-medium text-slate-500">
            {formatLeadCode(lead.id)}
          </span>
          <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 truncate">
            {lead.source}
          </span>
        </div>
        {isUpdating && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600" />}
      </div>

      <div className="mt-2">
        <Link
          to={`/leads/${lead.id}`}
          draggable={false}
          className="block text-sm font-semibold text-slate-900 hover:text-indigo-600 truncate"
        >
          {lead.leadName}
        </Link>
        {lead.companyName && (
          <p className="text-xs text-slate-500 truncate mt-0.5">{lead.companyName}</p>
        )}
      </div>

      <div className="mt-3 space-y-1.5 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{lead.mobile}</span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-medium text-slate-800 tabular-nums">
            <IndianRupee className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            {lead.estimatedBudget !== null && lead.estimatedBudget !== undefined
              ? formatCurrency(lead.estimatedBudget).replace(/^₹/, '')
              : '—'}
          </span>

          <span className="inline-flex items-center gap-1 text-slate-500">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            {formatDate(lead.followUpDate)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <AssigneeBadge assignedTo={lead.assignedTo} compact />
        </div>
      </div>

      {lead.project && (
        <Link
          to={`/projects/${lead.project.id}`}
          draggable={false}
          className="mt-3 flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100/70"
        >
          <FolderCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span className="truncate">
            {formatProjectCode(lead.project.id)} · {lead.project.projectName}
          </span>
        </Link>
      )}

      {lead.status === 'Converted' && !lead.project && (
        <Link
          to={`/leads/${lead.id}`}
          draggable={false}
          className="mt-3 flex items-center justify-between rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100/70"
        >
          <span>Create Project</span>
          <ArrowRight className="h-3 w-3 shrink-0" />
        </Link>
      )}

      {canEdit && (
        <div className="mt-3 pt-2.5 border-t border-slate-100">
          <label className="sr-only" htmlFor={`move-lead-${lead.id}`}>
            Move {lead.leadName} to status
          </label>
          <select
            id={`move-lead-${lead.id}`}
            value={lead.status}
            disabled={isUpdating}
            onChange={(e) => onStatusSelect(lead, e.target.value)}
            aria-label={`Move ${lead.leadName} to status`}
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none disabled:opacity-60 cursor-pointer"
          >
            {LEAD_STATUSES.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                Move to: {statusOption}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
