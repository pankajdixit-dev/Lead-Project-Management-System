import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import AlertBanner from './AlertBanner';
import leadService from '../../services/leadService';
import projectService from '../../services/projectService';
import { formatCurrency, formatDate } from '../../utils/formatters';

const MAX_EXCEL_BYTES = 5 * 1024 * 1024;

const extractErrorMessage = async (error, fallback) => {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      return fallback;
    }
  }
  return error?.response?.data?.message || error?.message || fallback;
};

const triggerBlobDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function ExcelImportModal({ isOpen, entityType = 'leads', onClose, onImportSuccess }) {
  const fileInputRef = useRef(null);
  const isLeads = entityType === 'leads';
  const entityLabel = isLeads ? 'Leads' : 'Projects';

  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [activeTab, setActiveTab] = useState('valid');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const resetModalState = () => {
    setPreviewData(null);
    setActiveTab('valid');
    setError('');
    setDragActive(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (previewing || importing) return;
    resetModalState();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    setError('');
    setDownloadingTemplate(true);
    try {
      const blob = isLeads
        ? await leadService.downloadLeadTemplate()
        : await projectService.downloadProjectTemplate();
      triggerBlobDownload(
        blob,
        isLeads ? 'leads-import-template.xlsx' : 'projects-import-template.xlsx'
      );
    } catch (err) {
      setError(await extractErrorMessage(err, `Failed to download ${entityLabel} Excel template.`));
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleFileSelect = async (file) => {
    if (!file) return;
    setError('');

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setError('Only .xlsx Excel files are supported.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size <= 0) {
      setError('Selected Excel file is empty.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_EXCEL_BYTES) {
      setError('Excel file size exceeds the 5 MB limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setPreviewing(true);
    try {
      const response = isLeads
        ? await leadService.previewLeadImport(file)
        : await projectService.previewProjectImport(file);

      const data = response.data;
      setPreviewData(data);
      setActiveTab(data?.validRows?.length > 0 ? 'valid' : 'invalid');
    } catch (err) {
      setError(await extractErrorMessage(err, 'Failed to parse and preview the Excel file.'));
    } finally {
      setPreviewing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    const validRows = previewData?.validRows || [];
    if (validRows.length === 0) return;

    setError('');
    setImporting(true);
    try {
      const response = isLeads
        ? await leadService.confirmLeadImport(validRows)
        : await projectService.confirmProjectImport(validRows);

      const result = response.data || {};
      const importedCount = result.importedCount ?? validRows.length;
      const skippedCount = result.skippedCount ?? 0;
      const message =
        skippedCount > 0
          ? `${importedCount} ${isLeads ? 'lead(s)' : 'project(s)'} imported. ${skippedCount} duplicate(s) skipped.`
          : response.message || `${importedCount} ${isLeads ? 'lead(s)' : 'project(s)'} imported successfully.`;

      resetModalState();
      onImportSuccess(message);
    } catch (err) {
      setError(await extractErrorMessage(err, `Failed to import ${entityLabel.toLowerCase()}.`));
    } finally {
      setImporting(false);
    }
  };

  const summary = previewData?.summary;
  const validRows = previewData?.validRows || [];
  const invalidRows = previewData?.invalidRows || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 id="excel-import-modal-title" className="text-base font-semibold text-slate-900">
                Import {entityLabel} from Excel (.xlsx)
              </h3>
              <p className="text-xs text-slate-500">
                Download the template, upload your workbook to preview valid/invalid rows, then confirm import.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={previewing || importing}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 cursor-pointer"
            aria-label="Close import modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div>
              <p className="text-sm font-medium text-slate-900">Step 1: Use Official Template</p>
              <p className="text-xs text-slate-500">
                Includes required columns, dropdown options, INR budget formatting, and sample row.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              disabled={downloadingTemplate || previewing || importing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              {downloadingTemplate ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download {isLeads ? 'Lead' : 'Project'} Template
            </button>
          </div>

          {!previewData ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!previewing) setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (!previewing && e.dataTransfer?.files?.[0]) {
                  handleFileSelect(e.dataTransfer.files[0]);
                }
              }}
              onClick={() => !previewing && fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !previewing) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                dragActive
                  ? 'border-indigo-500 bg-indigo-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-slate-50'
              }`}
            >
              {previewing ? (
                <>
                  <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                  <p className="mt-3 text-sm font-medium text-slate-700">
                    Validating workbook and checking duplicates...
                  </p>
                </>
              ) : (
                <>
                  <Upload className="h-8 w-8 text-slate-400" />
                  <p className="mt-3 text-sm font-medium text-slate-700">
                    Click to select or drag & drop an .xlsx file here
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Max 5 MB · Up to 500 rows · Duplicates and invalid rows will be flagged before import
                  </p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-800">
                  Previewing: <span className="font-semibold text-slate-900">{previewData.fileName}</span>
                </p>
                <button
                  type="button"
                  onClick={resetModalState}
                  disabled={importing}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  Choose another file
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Total Rows</p>
                  <p className="mt-1 text-lg font-semibold text-slate-900">{summary?.totalRows || 0}</p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-xs text-emerald-700">Ready to Import</p>
                  <p className="mt-1 text-lg font-semibold text-emerald-800">{summary?.validCount || 0}</p>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                  <p className="text-xs text-rose-700">Invalid / Skipped</p>
                  <p className="mt-1 text-lg font-semibold text-rose-800">{summary?.invalidCount || 0}</p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs text-amber-700">Duplicates Flagged</p>
                  <p className="mt-1 text-lg font-semibold text-amber-800">{summary?.duplicateCount || 0}</p>
                </div>
              </div>

              <div className="flex border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('valid')}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-medium cursor-pointer ${
                    activeTab === 'valid'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Valid Records ({validRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('invalid')}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-medium cursor-pointer ${
                    activeTab === 'invalid'
                      ? 'border-rose-600 text-rose-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <AlertCircle className="h-4 w-4" />
                  Invalid &amp; Duplicates ({invalidRows.length})
                </button>
              </div>

              {activeTab === 'valid' ? (
                validRows.length === 0 ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-500">
                    No valid rows found in this file. Switch to Invalid &amp; Duplicates to inspect errors.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5">Row</th>
                          {isLeads ? (
                            <>
                              <th className="px-3 py-2.5">Lead Name</th>
                              <th className="px-3 py-2.5">Email</th>
                              <th className="px-3 py-2.5">Mobile</th>
                              <th className="px-3 py-2.5">Status</th>
                              <th className="px-3 py-2.5">Source</th>
                              <th className="px-3 py-2.5">Budget (INR)</th>
                              <th className="px-3 py-2.5">Follow-up</th>
                            </>
                          ) : (
                            <>
                              <th className="px-3 py-2.5">Project Name</th>
                              <th className="px-3 py-2.5">Client</th>
                              <th className="px-3 py-2.5">Email</th>
                              <th className="px-3 py-2.5">Status</th>
                              <th className="px-3 py-2.5">Priority</th>
                              <th className="px-3 py-2.5">Budget (INR)</th>
                              <th className="px-3 py-2.5">Progress</th>
                              <th className="px-3 py-2.5">Deadline</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                        {validRows.map((row) => (
                          <tr key={row.rowNumber}>
                            <td className="px-3 py-2 font-medium text-slate-500">#{row.rowNumber}</td>
                            {isLeads ? (
                              <>
                                <td className="px-3 py-2 font-medium text-slate-900">{row.leadName}</td>
                                <td className="px-3 py-2">{row.email}</td>
                                <td className="px-3 py-2">{row.mobile}</td>
                                <td className="px-3 py-2">{row.status}</td>
                                <td className="px-3 py-2">{row.source}</td>
                                <td className="px-3 py-2">{formatCurrency(row.estimatedBudget)}</td>
                                <td className="px-3 py-2">{formatDate(row.followUpDate)}</td>
                              </>
                            ) : (
                              <>
                                <td className="px-3 py-2 font-medium text-slate-900">{row.projectName}</td>
                                <td className="px-3 py-2">{row.clientName}</td>
                                <td className="px-3 py-2">{row.clientEmail}</td>
                                <td className="px-3 py-2">{row.status}</td>
                                <td className="px-3 py-2">{row.priority}</td>
                                <td className="px-3 py-2">{formatCurrency(row.budget)}</td>
                                <td className="px-3 py-2">{row.progress}%</td>
                                <td className="px-3 py-2">{formatDate(row.deadline)}</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : invalidRows.length === 0 ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 py-8 text-center text-sm text-emerald-700">
                  All rows passed validation with no duplicates!
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-rose-200">
                  <table className="min-w-full divide-y divide-rose-200 text-xs">
                    <thead className="bg-rose-50 text-left font-semibold text-rose-800">
                      <tr>
                        <th className="px-3 py-2.5">Row</th>
                        <th className="px-3 py-2.5">Record</th>
                        <th className="px-3 py-2.5">Type</th>
                        <th className="px-3 py-2.5">Row-wise Errors</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-100 bg-white text-slate-700">
                      {invalidRows.map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="px-3 py-2.5 font-medium text-slate-600">#{row.rowNumber}</td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-900">
                              {(isLeads ? row.data?.leadName : row.data?.projectName) || '—'}
                            </p>
                            <p className="text-slate-500">
                              {(isLeads ? row.data?.email : row.data?.clientEmail) || '—'}
                            </p>
                          </td>
                          <td className="px-3 py-2.5">
                            {row.isDuplicate ? (
                              <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                                Duplicate
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-rose-100 px-2 py-0.5 font-medium text-rose-800">
                                Validation Error
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <ul className="list-disc pl-4 space-y-0.5 text-rose-700">
                              {(row.errors || []).map((errMsg, idx) => (
                                <li key={idx}>{errMsg}</li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <p className="text-xs text-slate-500">
            Existing records are never silently overwritten. Only valid records shown above will be imported.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={previewing || importing}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              Cancel
            </button>
            {previewData && (
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={validRows.length === 0 || importing}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {importing
                    ? 'Importing...'
                    : `Import ${validRows.length} Valid ${isLeads ? 'Lead(s)' : 'Project(s)'}`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
