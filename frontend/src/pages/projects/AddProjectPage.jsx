import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import projectService from '../../services/projectService';
import ProjectForm from '../../components/forms/ProjectForm';

export default function AddProjectPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setApiError('');
    try {
      const response = await projectService.createProject(payload);
      const created = response.data?.project;
      navigate('/projects', {
        state: {
          successMessage: `Project "${created?.projectName || payload.projectName}" created successfully.`,
        },
      });
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to create project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Projects</span>
        </Link>
        <h2 className="mt-2 text-xl font-semibold text-slate-900">Create New Project</h2>
        <p className="mt-1 text-sm text-slate-500">
          Set client details, budget, schedule, priority, and initial progress.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <ProjectForm
          onSubmit={handleSubmit}
          onCancel={() => navigate('/projects')}
          submitLabel="Create Project"
          submitting={submitting}
          apiError={apiError}
        />
      </div>
    </div>
  );
}
