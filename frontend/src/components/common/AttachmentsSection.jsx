import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  File,
  FileImage,
  FileText,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import AlertBanner from './AlertBanner';
import AttachmentPreviewModal from './AttachmentPreviewModal';
import ConfirmModal from './ConfirmModal';
import {
  deleteAttachment,
  downloadAttachmentFile,
  getLeadAttachments,
  getProjectAttachments,
  uploadLeadAttachments,
  uploadProjectAttachments,
} from '../../services/attachmentService';
import { formatDateTime, formatFileSize } from '../../utils/formatters';

const ALLOWED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx'];
const MAX_FILES_PER_UPLOAD = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ACCEPT_ATTRIBUTE = '.pdf,.jpg,.jpeg,.png,.doc,.docx';

const getExtension = (filename = '') => {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
};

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

const normalizeExtension = (ext = '') => ext.toLowerCase().replace(/^\./, '');

const getBadgeStyles = (extension) => {
  switch (normalizeExtension(extension)) {
    case 'pdf':
      return 'bg-rose-50 text-rose-700 ring-rose-600/20';
    case 'jpg':
    case 'jpeg':
    case 'png':
      return 'bg-sky-50 text-sky-700 ring-sky-600/20';
    case 'doc':
    case 'docx':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-600/20';
    default:
      return 'bg-slate-100 text-slate-700 ring-slate-600/20';
  }
};

const AttachmentIcon = ({ extension }) => {
  const normalized = normalizeExtension(extension);
  if (['jpg', 'jpeg', 'png'].includes(normalized)) {
    return <FileImage className="h-5 w-5 text-sky-600" />;
  }
  if (['pdf', 'doc', 'docx'].includes(normalized)) {
    return <FileText className="h-5 w-5 text-indigo-600" />;
  }
  return <File className="h-5 w-5 text-slate-500" />;
};

export default function AttachmentsSection({ entityType, entityId }) {
  const { hasPermission } = useAuth();
  const canUploadAttachments = hasPermission('canUploadAttachments');
  const canDeleteAttachments = hasPermission('canDeleteAttachments');
  const fileInputRef = useRef(null);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAttachments = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    try {
      const response =
        entityType === 'lead'
          ? await getLeadAttachments(entityId)
          : await getProjectAttachments(entityId);
      setAttachments(response.data?.attachments || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load attachments.');
    } finally {
      setLoading(false);
    }
  }, [entityId, entityType]);

  useEffect(() => {
    loadAttachments();
  }, [loadAttachments]);

  const validateSelectedFiles = (files) => {
    if (!files || files.length === 0) {
      return 'Please select at least one file to upload.';
    }
    if (files.length > MAX_FILES_PER_UPLOAD) {
      return `Maximum ${MAX_FILES_PER_UPLOAD} files can be uploaded at once.`;
    }

    for (const file of files) {
      const ext = getExtension(file.name);
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        return `Unsupported file "${file.name}". Allowed types: PDF, JPG, JPEG, PNG, DOC, DOCX.`;
      }
      if (file.size <= 0) {
        return `File "${file.name}" is empty and cannot be uploaded.`;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return `File "${file.name}" exceeds the 10 MB size limit.`;
      }
    }

    return null;
  };

  const handleUploadFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setError('');
    setSuccess('');

    const validationError = validateSelectedFiles(files);
    if (validationError) {
      setError(validationError);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const onUploadProgress = (event) => {
        if (event.total) {
          setUploadProgress(Math.round((event.loaded * 100) / event.total));
        }
      };

      const response =
        entityType === 'lead'
          ? await uploadLeadAttachments(entityId, files, onUploadProgress)
          : await uploadProjectAttachments(entityId, files, onUploadProgress);

      const created = response.data?.attachments || [];
      setAttachments((prev) => [...created, ...prev]);
      setSuccess(response.message || `${created.length} file(s) uploaded successfully.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload attachment(s).');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (uploading) return;
    if (event.dataTransfer?.files?.length) {
      handleUploadFiles(event.dataTransfer.files);
    }
  };

  const handleDownload = async (attachment) => {
    setError('');
    setDownloadingId(attachment.id);
    try {
      const blob = await downloadAttachmentFile(attachment.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      const message = await extractBlobErrorMessage(err, 'Failed to download attachment.');
      setError(message);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await deleteAttachment(deleteTarget.id);
      setAttachments((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (previewTarget?.id === deleteTarget.id) {
        setPreviewTarget(null);
      }
      setSuccess(`Deleted "${deleteTarget.originalName}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete attachment.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Paperclip className="h-4 w-4 text-indigo-600" />
            File Attachments ({attachments.length})
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Supported: PDF, JPG, JPEG, PNG, DOC, DOCX &middot; Max 10 MB per file &middot; Up to 5 files per upload
          </p>
        </div>

        {canUploadAttachments && (
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {uploading ? `Uploading${uploadProgress ? ` ${uploadProgress}%` : '...'}` : 'Upload Files'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTRIBUTE}
              className="hidden"
              onChange={(e) => handleUploadFiles(e.target.files)}
            />
          </>
        )}
      </div>

      {error && (
        <div className="mt-4">
          <AlertBanner type="error" message={error} onClose={() => setError('')} />
        </div>
      )}

      {success && (
        <div className="mt-4">
          <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />
        </div>
      )}

      {canUploadAttachments && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${
            dragActive
              ? 'border-indigo-500 bg-indigo-50/70'
              : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-slate-50'
          }`}
        >
          <Upload className="h-6 w-6 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            {uploading
              ? `Uploading file(s)${uploadProgress ? ` (${uploadProgress}%)` : '...'}`
              : 'Click to browse or drag and drop files here'}
          </p>
          <p className="mt-1 text-xs text-slate-500">PDF, JPG, JPEG, PNG, DOC, DOCX up to 10 MB</p>
        </div>
      )}

      <div className="mt-5">
        {loading ? (
          <div className="flex items-center justify-center py-8 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span className="ml-2 text-sm">Loading attachments...</span>
          </div>
        ) : attachments.length === 0 ? (
          <div className="rounded-lg border border-slate-100 bg-slate-50/50 py-8 text-center text-sm text-slate-500">
            No files attached yet. Upload a document or image above.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {attachments.map((attachment) => (
              <li
                key={attachment.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                    <AttachmentIcon extension={attachment.extension} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {attachment.originalName}
                      </p>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ring-1 ring-inset ${getBadgeStyles(
                          attachment.extension
                        )}`}
                      >
                        {normalizeExtension(attachment.extension)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatFileSize(attachment.sizeBytes)}
                      {attachment.uploadedBy?.name ? ` · Uploaded by ${attachment.uploadedBy.name}` : ''}
                      {` · ${formatDateTime(attachment.createdAt)}`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  {attachment.isPreviewable && (
                    <button
                      type="button"
                      onClick={() => setPreviewTarget(attachment)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownload(attachment)}
                    disabled={downloadingId === attachment.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    {downloadingId === attachment.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Download
                  </button>
                  {canDeleteAttachments && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(attachment)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AttachmentPreviewModal
        attachment={previewTarget}
        onClose={() => setPreviewTarget(null)}
        onDownload={handleDownload}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Attachment"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.originalName}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
