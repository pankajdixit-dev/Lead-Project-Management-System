import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import projectService from '../../services/projectService';
import ProjectForm from '../../components/forms/ProjectForm';
import AlertBanner from '../../components/common/AlertBanner';
import { formatProjectCode } from '../../utils/formatters';

export default function EditProjectPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    projectService
      .getProjectById(id)
      .then((res) => {
        if (active) setProject(res.data?.project || null);
      })
      .catch((err) => {
        if (active) {
          setLoadError(err.response?.data?.message || 'Failed to load project details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setApiError('');
    try {
      await projectService.updateProject(id, payload);
      navigate(`/projects/${id}`, {
        state: { successMessage: 'Project updated successfully.' },
      });
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to update project.');
    } finally {
      setSubmitting(false);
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

  if (loadError || !project) {
    return (
      <div className="max-w-2xl space-y-4">
        <AlertBanner type="error" message={loadError || 'Project not found.'} />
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

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          to={`/projects/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Project Details</span>
        </Link>
        <h2 className="mt-2 text-xl font-semibold text-slate-900">
          Edit Project {formatProjectCode(project.id)}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Update timeline, priority, completion percentage, or project description.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <ProjectForm
          initialData={project}
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/projects/${id}`)}
          submitLabel="Update Project"
          submitting={submitting}
          apiError={apiError}
        />
      </div>
    </div>
  );
}
