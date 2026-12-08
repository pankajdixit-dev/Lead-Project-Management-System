import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import leadService from '../../services/leadService';
import LeadForm from '../../components/forms/LeadForm';
import AlertBanner from '../../components/common/AlertBanner';
import { formatLeadCode } from '../../utils/formatters';

export default function EditLeadPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    leadService
      .getLeadById(id)
      .then((res) => {
        if (active) {
          setLead(res.data?.lead || null);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err.response?.data?.message || 'Failed to load lead details.');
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
      await leadService.updateLead(id, payload);
      navigate(`/leads/${id}`, {
        state: { successMessage: 'Lead updated successfully.' },
      });
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to update lead.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
        <p className="text-sm">Loading lead details...</p>
      </div>
    );
  }

  if (loadError || !lead) {
    return (
      <div className="max-w-2xl space-y-4">
        <AlertBanner type="error" message={loadError || 'Lead not found.'} />
        <Link
          to="/leads"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Leads</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          to={`/leads/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Lead Details</span>
        </Link>
        <h2 className="mt-2 text-xl font-semibold text-slate-900">
          Edit Lead {formatLeadCode(lead.id)}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Update lead contact information, status, or follow-up notes.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <LeadForm
          initialData={lead}
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/leads/${id}`)}
          submitLabel="Update Lead"
          submitting={submitting}
          apiError={apiError}
        />
      </div>
    </div>
  );
}
