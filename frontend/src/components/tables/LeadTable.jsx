import { Link } from 'react-router-dom';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import AssigneeBadge from '../common/AssigneeBadge';
import StatusBadge from '../common/StatusBadge';
import { formatDate, formatLeadCode } from '../../utils/formatters';

export default function LeadTable({ leads, onDeleteClick }) {
  const { hasPermission } = useAuth();
  const canEditLeads = hasPermission('canEditLeads');
  const canDeleteLeads = hasPermission('canDeleteLeads');
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-left">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Lead ID
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Lead Name
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Company
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Email
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Phone
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Service
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Source
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Status
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Assigned To
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Follow-up Date
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white">
          {leads.map((lead) => (
            <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
              <td className="px-4 py-3.5 text-xs font-mono font-medium text-slate-600 whitespace-nowrap">
                {formatLeadCode(lead.id)}
              </td>
              <td className="px-4 py-3.5 text-sm font-medium text-slate-900 whitespace-nowrap">
                <Link to={`/leads/${lead.id}`} className="hover:text-indigo-600">
                  {lead.leadName}
                </Link>
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                {lead.companyName || '—'}
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                {lead.email}
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                {lead.mobile}
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-700 max-w-[180px] truncate">
                {lead.interestedService}
              </td>
              <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                  {lead.source}
                </span>
              </td>
              <td className="px-4 py-3.5 whitespace-nowrap">
                <StatusBadge status={lead.status} />
              </td>
              <td className="px-4 py-3.5 whitespace-nowrap">
                <AssigneeBadge assignedTo={lead.assignedTo} />
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                {formatDate(lead.followUpDate)}
              </td>
              <td className="px-4 py-3.5 text-right whitespace-nowrap">
                <div className="inline-flex items-center justify-end gap-1.5">
                  <Link
                    to={`/leads/${lead.id}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    title="View details"
                  >
                    <Eye className="h-4 w-4" />
                  </Link>
                  {canEditLeads && (
                    <Link
                      to={`/leads/${lead.id}/edit`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                      title="Edit lead"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                  )}
                  {canDeleteLeads && (
                    <button
                      type="button"
                      onClick={() => onDeleteClick(lead)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Delete lead"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
