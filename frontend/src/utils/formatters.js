export const LEAD_SOURCES = [
  'Website',
  'WhatsApp',
  'Instagram',
  'Facebook',
  'LinkedIN',
  'Freelancer',
  'Upwork',
  'Justdial',
  'Reference',
  'Direct Contact',
  'Other',
];

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Follow-up',
  'Converted',
  'Lost',
];

export const ACTIVITY_TYPES = [
  { value: 'CALL', label: 'Call' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'MEETING', label: 'Meeting' },
  { value: 'NOTE', label: 'Note' },
  { value: 'OTHER', label: 'Other' },
];

export const PROJECT_STATUSES = [
  'Planning',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
];

export const PROJECT_PRIORITIES = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

export const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'Review',
  'Completed',
];

export const TASK_PRIORITIES = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

export const NOTIFICATION_TYPE_OPTIONS = [
  { value: 'LEAD_FOLLOWUP_UPCOMING', label: 'Upcoming Follow-up' },
  { value: 'LEAD_FOLLOWUP_OVERDUE', label: 'Overdue Follow-up' },
  { value: 'PROJECT_DEADLINE_UPCOMING', label: 'Project Deadline' },
  { value: 'TASK_DUE_UPCOMING', label: 'Task Due Soon' },
  { value: 'TASK_OVERDUE', label: 'Overdue Task' },
];

export const formatLeadCode = (id) => {
  if (!id) return '—';
  return `LD-${String(id).padStart(4, '0')}`;
};

export const formatProjectCode = (id) => {
  if (!id) return '—';
  return `PRJ-${String(id).padStart(4, '0')}`;
};

export const formatTaskCode = (id) => {
  if (!id) return '—';
  return `TSK-${String(id).padStart(4, '0')}`;
};

export const isTaskOverdue = (task) => {
  if (!task?.dueDate || task.status === 'Completed') return false;
  if (typeof task.isOverdue === 'boolean') return task.isOverdue;
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return new Date(task.dueDate) < todayUtc;
};

export const DEFAULT_DATE_FORMAT = 'MMM DD, YYYY';

export const SUPPORTED_DATE_FORMATS = [
  'MMM DD, YYYY',
  'DD MMM YYYY',
  'DD/MM/YYYY',
  'MM/DD/YYYY',
  'YYYY-MM-DD',
];

let activeDateFormat = DEFAULT_DATE_FORMAT;

export const setDisplayDateFormat = (nextFormat) => {
  activeDateFormat = SUPPORTED_DATE_FORMATS.includes(nextFormat)
    ? nextFormat
    : DEFAULT_DATE_FORMAT;
};

export const getDisplayDateFormat = () => activeDateFormat;

export const formatDate = (value, overrideFormat) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const fmt = SUPPORTED_DATE_FORMATS.includes(overrideFormat)
    ? overrideFormat
    : activeDateFormat;

  const pad = (n) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());

  switch (fmt) {
    case 'DD MMM YYYY':
      return date.toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      });
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`;
    case 'MMM DD, YYYY':
    default:
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
  }
};

export const toDateInputValue = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = formatDate(date);
  const timePart = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart}, ${timePart}`;
};

export const toDateTimeLocalValue = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export const formatCurrency = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatFileSize = (bytes) => {
  if (bytes === null || bytes === undefined || !Number.isFinite(Number(bytes))) return '—';
  const num = Number(bytes);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
};
