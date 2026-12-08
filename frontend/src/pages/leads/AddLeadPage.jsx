import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import leadService from '../../services/leadService';
import LeadForm from '../../components/forms/LeadForm';

export default function AddLeadPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setApiError('');
    try {
      const response = await leadService.createLead(payload);
      const createdLead = response.data?.lead;
      navigate('/leads', {
        state: {
          successMessage: `Lead "${createdLead?.leadName || payload.leadName}" created successfully.`,
        },
      });
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to create lead.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            to="/leads"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to All Leads</span>
          </Link>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">Create New Lead</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter client details, service interest, lead source, and follow-up schedule.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <LeadForm
          onSubmit={handleSubmit}
          onCancel={() => navigate('/leads')}
          submitLabel="Create Lead"
          submitting={submitting}
          apiError={apiError}
        />
      </div>
    </div>
  );
}
