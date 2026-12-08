import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  IndianRupee,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Trash2,
  User,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { mergeAssigneeOption, useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import projectService from '../../services/projectService';
import AlertBanner from '../../components/common/AlertBanner';
import AssigneeBadge from '../../components/common/AssigneeBadge';
import AttachmentsSection from '../../components/common/AttachmentsSection';
import ConfirmModal from '../../components/common/ConfirmModal';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import ProgressBar from '../../components/common/ProgressBar';
import ProjectTasksSection from '../../components/projects/ProjectTasksSection';
import {
  formatCurrency,
  formatDate,
  formatLeadCode,
  formatProjectCode,
} from '../../utils/formatters';

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, hasPermission } = useAuth();
  const { employees } = useEmployeeOptions();

  const canEditProjects = hasPermission('canEditProjects');
  const canDeleteProjects = hasPermission('canDeleteProjects');

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage || '');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState('');

  useEffect(() => {
    if (location.state?.successMessage) {
      setSuccessMessage(location.state.successMessage);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    projectService
      .getProjectById(id)
      .then((res) => {
        if (active) {
          const loaded = res.data?.project || null;
          setProject(loaded);
          setSelectedAssigneeId(loaded?.assignedToId ? String(loaded.assignedToId) : '');
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load project details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await projectService.deleteProject(id);
      navigate('/projects', {
        state: { successMessage: `Project "${project?.projectName}" deleted successfully.` },
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete project.');
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleAssignProject = async (e) => {
    e.preventDefault();
    setAssigning(true);
    setAssignError('');
    setSuccessMessage('');
    try {
      const nextAssigneeId = selectedAssigneeId ? Number(selectedAssigneeId) : null;
      const res = await projectService.assignProject(id, nextAssigneeId);
      const updated = res.data?.project;
      if (updated) {
        setProject(updated);
        setSelectedAssigneeId(updated.assignedToId ? String(updated.assignedToId) : '');
      }
      setSuccessMessage('Project assignment updated successfully.');
    } catch (err) {
      setAssignError(err.response?.data?.message || 'Failed to update project assignment.');
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
        <p className="text-sm">Loading project details...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="max-w-2xl space-y-4">
        <AlertBanner type="error" message={error || 'Project not found.'} />
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Projects</span>
        </Link>
      </div>
    );
  }

  const assigneeOptions = mergeAssigneeOption(employees, project.assignedTo);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to All Projects</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-mono font-semibold text-slate-700">
              {formatProjectCode(project.id)}
            </span>
            <h2 className="text-xl font-semibold text-slate-900">{project.projectName}</h2>
            <StatusBadge status={project.status} />
            <PriorityBadge priority={project.priority} />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {canEditProjects && (
            <Link
              to={`/projects/${project.id}/edit`}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </Link>
          )}
          {canDeleteProjects && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {assignError && (
        <AlertBanner type="error" message={assignError} onClose={() => setAssignError('')} />
      )}

      {successMessage && (
        <AlertBanner
          type="success"
          message={successMessage}
          onClose={() => setSuccessMessage('')}
        />
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Overall Progress
            </span>
            <span className="text-sm font-semibold text-slate-900">{project.progress}%</span>
          </div>
          <ProgressBar value={project.progress} showLabel={false} />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <User className="h-3.5 w-3.5" />
              Client Name
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{project.clientName}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              Company
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {project.companyName || '—'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <IndianRupee className="h-3.5 w-3.5" />
              Budget
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatCurrency(project.budget)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Mail className="h-3.5 w-3.5" />
              Client Email
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900 break-all">
              {project.clientEmail}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Phone className="h-3.5 w-3.5" />
              Client Phone
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{project.clientPhone}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              Start Date
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(project.startDate)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              Deadline
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(project.deadline)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Created On
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(project.createdAt)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {project.createdBy?.name ? `By ${project.createdBy.name}` : 'Historical record'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Last Updated
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(project.updatedAt)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {project.updatedBy?.name ? `By ${project.updatedBy.name}` : 'No recorded modifier'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <UserCheck className="h-3.5 w-3.5" />
              Assigned Employee
            </p>
            <div className="mt-2">
              <AssigneeBadge assignedTo={project.assignedTo} />
            </div>
            {isAdmin && (
              <form onSubmit={handleAssignProject} className="mt-3 flex items-center gap-2">
                <select
                  value={selectedAssigneeId}
                  onChange={(e) => setSelectedAssigneeId(e.target.value)}
                  disabled={assigning}
                  aria-label="Assign project to employee"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {assigneeOptions.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {emp.name}
                      {emp.isCurrentInactive ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={
                    assigning ||
                    (selectedAssigneeId || '') === (project.assignedToId ? String(project.assignedToId) : '')
                  }
                  className="rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {assigning ? 'Saving...' : 'Assign'}
                </button>
              </form>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Related Lead
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {project.lead ? (
                <Link to={`/leads/${project.lead.id}`} className="text-indigo-600 hover:underline">
                  {formatLeadCode(project.lead.id)} — {project.lead.leadName}
                </Link>
              ) : (
                'Standalone Project'
              )}
            </p>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-900">Project Description / Notes</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 leading-relaxed">
            {project.description || 'No project description or notes recorded.'}
          </p>
        </div>
      </div>

      <ProjectTasksSection projectId={project.id} />

      <AttachmentsSection entityType="project" entityId={project.id} />

      <ConfirmModal
        isOpen={confirmOpen}
        title="Delete Project"
        message={`Are you sure you want to delete "${project.projectName}"? This action cannot be undone.`}
        confirmLabel="Delete Project"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => !deleting && setConfirmOpen(false)}
      />
    </div>
  );
}
