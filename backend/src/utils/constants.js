const LEAD_SOURCES = [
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

const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Follow-up',
  'Converted',
  'Lost',
];

const ACTIVITY_TYPES = [
  'CALL',
  'WHATSAPP',
  'EMAIL',
  'MEETING',
  'NOTE',
  'OTHER',
];

const PROJECT_STATUSES = [
  'Planning',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
];

const PROJECT_PRIORITIES = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'Review',
  'Completed',
];

const TASK_PRIORITIES = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

const NOTIFICATION_TYPES = [
  'LEAD_FOLLOWUP_UPCOMING',
  'LEAD_FOLLOWUP_OVERDUE',
  'PROJECT_DEADLINE_UPCOMING',
  'TASK_DUE_UPCOMING',
  'TASK_OVERDUE',
];

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_ATTACHMENTS_PER_UPLOAD = 5;

const ALLOWED_ATTACHMENT_TYPES = {
  '.pdf': ['application/pdf'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
};

const PREVIEWABLE_ATTACHMENT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

const MAX_EXCEL_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_EXCEL_IMPORT_ROWS = 500;
const EXCEL_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ALLOWED_EXCEL_EXTENSIONS = ['.xlsx'];
const ALLOWED_EXCEL_MIME_TYPES = [EXCEL_MIME_TYPE];

const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_LOGO_TYPES = {
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
};

const FIXED_CURRENCY = {
  code: 'INR',
  symbol: '₹',
  locale: 'en-IN',
};

const SUPPORTED_DATE_FORMATS = [
  'MMM DD, YYYY',
  'DD MMM YYYY',
  'DD/MM/YYYY',
  'MM/DD/YYYY',
  'YYYY-MM-DD',
];

const SUPPORTED_PAGE_SIZES = [10, 20, 25, 50];
const MIN_REMINDER_WINDOW_DAYS = 1;
const MAX_REMINDER_WINDOW_DAYS = 30;
const MIN_SCHEDULER_INTERVAL_MINUTES = 5;
const MAX_SCHEDULER_INTERVAL_MINUTES = 1440;

const USER_ROLES = ['ADMIN', 'EMPLOYEE'];

const EMPLOYEE_PERMISSION_KEYS = [
  'canCreateLeads',
  'canEditLeads',
  'canDeleteLeads',
  'canConvertLeads',
  'canCreateProjects',
  'canEditProjects',
  'canDeleteProjects',
  'canManageTasks',
  'canManageActivities',
  'canUploadAttachments',
  'canDeleteAttachments',
  'canExportData',
];

const DEFAULT_EMPLOYEE_PERMISSIONS = {
  canCreateLeads: true,
  canEditLeads: true,
  canDeleteLeads: false,
  canConvertLeads: false,
  canCreateProjects: false,
  canEditProjects: true,
  canDeleteProjects: false,
  canManageTasks: true,
  canManageActivities: true,
  canUploadAttachments: true,
  canDeleteAttachments: false,
  canExportData: false,
};

module.exports = {
  LEAD_SOURCES,
  LEAD_STATUSES,
  ACTIVITY_TYPES,
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  TASK_STATUSES,
  TASK_PRIORITIES,
  NOTIFICATION_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_ATTACHMENTS_PER_UPLOAD,
  ALLOWED_ATTACHMENT_TYPES,
  PREVIEWABLE_ATTACHMENT_EXTENSIONS,
  MAX_EXCEL_FILE_SIZE_BYTES,
  MAX_EXCEL_IMPORT_ROWS,
  EXCEL_MIME_TYPE,
  ALLOWED_EXCEL_EXTENSIONS,
  ALLOWED_EXCEL_MIME_TYPES,
  MAX_LOGO_SIZE_BYTES,
  ALLOWED_LOGO_TYPES,
  FIXED_CURRENCY,
  SUPPORTED_DATE_FORMATS,
  SUPPORTED_PAGE_SIZES,
  MIN_REMINDER_WINDOW_DAYS,
  MAX_REMINDER_WINDOW_DAYS,
  MIN_SCHEDULER_INTERVAL_MINUTES,
  MAX_SCHEDULER_INTERVAL_MINUTES,
  USER_ROLES,
  EMPLOYEE_PERMISSION_KEYS,
  DEFAULT_EMPLOYEE_PERMISSIONS,
};
