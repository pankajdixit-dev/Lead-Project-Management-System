import { useEffect, useState } from 'react';
import { AlertCircle, Download, FileText, Loader2, X } from 'lucide-react';
import { fetchAttachmentPreviewBlob } from '../../services/attachmentService';
import { formatDateTime, formatFileSize } from '../../utils/formatters';

const extractBlobErrorMessage = async (error, fallback) => {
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

export default function AttachmentPreviewModal({ attachment, onClose, onDownload }) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!attachment) return undefined;

    let active = true;
    let createdUrl = null;

    const loadPreview = async () => {
      setLoading(true);
      setError('');
      setObjectUrl(null);

      try {
        const blob = await fetchAttachmentPreviewBlob(attachment.id);
        if (!active) return;
        const typedBlob = new Blob([blob], { type: attachment.mimeType || blob.type });
        createdUrl = URL.createObjectURL(typedBlob);
        setObjectUrl(createdUrl);
      } catch (err) {
        if (!active) return;
        const message = await extractBlobErrorMessage(err, 'Unable to load attachment preview.');
        setError(message);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadPreview();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [attachment]);

  if (!attachment) return null;

  const normalizedExt = (attachment.extension || '').toLowerCase().replace(/^\./, '');
  const isPdf = normalizedExt === 'pdf';
  const isImage = ['jpg', 'jpeg', 'png'].includes(normalizedExt);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attachment-preview-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
              <h3
                id="attachment-preview-title"
                className="truncate text-sm font-semibold text-slate-900 sm:text-base"
              >
                {attachment.originalName}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {normalizedExt.toUpperCase()} &middot; {formatFileSize(attachment.sizeBytes)} &middot; Uploaded{' '}
              {formatDateTime(attachment.createdAt)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onDownload && (
              <button
                type="button"
                onClick={() => onDownload(attachment)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-50 p-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
              <p className="mt-2 text-sm">Loading preview...</p>
            </div>
          ) : error ? (
            <div className="flex max-w-md flex-col items-center rounded-xl border border-rose-200 bg-rose-50 px-6 py-8 text-center">
              <AlertCircle className="h-7 w-7 text-rose-600" />
              <p className="mt-2 text-sm font-medium text-rose-800">{error}</p>
            </div>
          ) : objectUrl && isImage ? (
            <img
              src={objectUrl}
              alt={attachment.originalName}
              className="max-h-[72vh] w-auto max-w-full rounded-lg border border-slate-200 bg-white object-contain shadow-sm"
            />
          ) : objectUrl && isPdf ? (
            <iframe
              src={objectUrl}
              title={attachment.originalName}
              className="h-[72vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">
              Preview is not available for this file type. Use Download instead.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
