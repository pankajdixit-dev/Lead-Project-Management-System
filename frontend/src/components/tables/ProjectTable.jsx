import { Link } from 'react-router-dom';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import AssigneeBadge from '../common/AssigneeBadge';
import StatusBadge from '../common/StatusBadge';
import PriorityBadge from '../common/PriorityBadge';
import ProgressBar from '../common/ProgressBar';
import { formatCurrency, formatDate, formatProjectCode } from '../../utils/formatters';

export default function ProjectTable({ projects, onDeleteClick }) {
  const { hasPermission } = useAuth();
  const canEditProjects = hasPermission('canEditProjects');
  const canDeleteProjects = hasPermission('canDeleteProjects');
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-left">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Project ID
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Project Name
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Client Name
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Budget
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Start Date
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Deadline
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Status
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Priority
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Assigned To
            </th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Progress
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white">
          {projects.map((project) => (
            <tr key={project.id} className="hover:bg-slate-50/70 transition-colors">
              <td className="px-4 py-3.5 text-xs font-mono font-medium text-slate-600 whitespace-nowrap">
                {formatProjectCode(project.id)}
              </td>
              <td className="px-4 py-3.5 text-sm font-medium text-slate-900 whitespace-nowrap">
                <Link to={`/projects/${project.id}`} className="hover:text-indigo-600">
                  {project.projectName}
                </Link>
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-700 whitespace-nowrap">
                <div>{project.clientName}</div>
                {project.companyName && (
                  <div className="text-xs text-slate-400">{project.companyName}</div>
                )}
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-700 whitespace-nowrap tabular-nums">
                {formatCurrency(project.budget)}
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                {formatDate(project.startDate)}
              </td>
              <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                {formatDate(project.deadline)}
              </td>
              <td className="px-4 py-3.5 whitespace-nowrap">
                <StatusBadge status={project.status} />
              </td>
              <td className="px-4 py-3.5 whitespace-nowrap">
                <PriorityBadge priority={project.priority} />
              </td>
              <td className="px-4 py-3.5 whitespace-nowrap">
                <AssigneeBadge assignedTo={project.assignedTo} />
              </td>
              <td className="px-4 py-3.5 whitespace-nowrap">
                <ProgressBar value={project.progress} />
                {project.taskSummary && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Tasks: {project.taskSummary.completedTasks}/{project.taskSummary.totalTasks} (
                    {project.taskSummary.completionPercent}%)
                  </p>
                )}
              </td>
              <td className="px-4 py-3.5 text-right whitespace-nowrap">
                <div className="inline-flex items-center justify-end gap-1.5">
                  <Link
                    to={`/projects/${project.id}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    title="View details"
                  >
                    <Eye className="h-4 w-4" />
                  </Link>
                  {canEditProjects && (
                    <Link
                      to={`/projects/${project.id}/edit`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                      title="Edit project"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                  )}
                  {canDeleteProjects && (
                    <button
                      type="button"
                      onClick={() => onDeleteClick(project)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Delete project"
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
