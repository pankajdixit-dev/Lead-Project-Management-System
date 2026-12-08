const crypto = require('node:crypto');
const path = require('node:path');
const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const {
  FIXED_CURRENCY,
  MAX_REMINDER_WINDOW_DAYS,
  MAX_SCHEDULER_INTERVAL_MINUTES,
  MIN_REMINDER_WINDOW_DAYS,
  MIN_SCHEDULER_INTERVAL_MINUTES,
  SUPPORTED_DATE_FORMATS,
  SUPPORTED_PAGE_SIZES,
} = require('../utils/constants');
const { validateUploadedLogoFile } = require('../utils/fileValidation');
const {
  normalizeOptionalString,
  normalizeRequiredString,
  validateEmail,
  validatePhone,
} = require('../utils/validators');
const storageService = require('./storageService');

const SETTING_KEY = 'DEFAULT';

const SETTINGS_SELECT = {
  id: true,
  settingKey: true,
  companyName: true,
  companyEmail: true,
  companyPhone: true,
  companyAddress: true,
  companyLogoKey: true,
  currencyCode: true,
  currencySymbol: true,
  currencyLocale: true,
  dateFormat: true,
  notificationsEnabled: true,
  reminderWindowDays: true,
  schedulerIntervalMinutes: true,
  enableLeadUpcomingReminders: true,
  enableLeadOverdueReminders: true,
  enableProjectDeadlineReminders: true,
  enableTaskUpcomingReminders: true,
  enableTaskOverdueReminders: true,
  appTitle: true,
  defaultPageSize: true,
  createdAt: true,
  updatedAt: true,
};

const formatSettings = (record) => {
  if (!record) return null;
  const { companyLogoKey, ...safeFields } = record;
  return {
    ...safeFields,
    currencyCode: FIXED_CURRENCY.code,
    currencySymbol: FIXED_CURRENCY.symbol,
    currencyLocale: FIXED_CURRENCY.locale,
    hasCompanyLogo: Boolean(companyLogoKey),
    options: {
      supportedDateFormats: SUPPORTED_DATE_FORMATS,
      supportedPageSizes: SUPPORTED_PAGE_SIZES,
      reminderWindowRange: { min: MIN_REMINDER_WINDOW_DAYS, max: MAX_REMINDER_WINDOW_DAYS },
      schedulerIntervalRange: {
        min: MIN_SCHEDULER_INTERVAL_MINUTES,
        max: MAX_SCHEDULER_INTERVAL_MINUTES,
      },
    },
  };
};

const getOrInitSettingRecord = async () =>
  prisma.systemSetting.upsert({
    where: { settingKey: SETTING_KEY },
    update: {},
    create: { settingKey: SETTING_KEY },
    select: SETTINGS_SELECT,
  });

const getSettings = async () => {
  const record = await getOrInitSettingRecord();
  return formatSettings(record);
};

const getClientConfig = async () => {
  const record = await getOrInitSettingRecord();
  return {
    companyName: record.companyName,
    companyEmail: record.companyEmail,
    companyPhone: record.companyPhone,
    companyAddress: record.companyAddress,
    hasCompanyLogo: Boolean(record.companyLogoKey),
    currencyCode: FIXED_CURRENCY.code,
    currencySymbol: FIXED_CURRENCY.symbol,
    currencyLocale: FIXED_CURRENCY.locale,
    dateFormat: record.dateFormat,
    appTitle: record.appTitle,
    defaultPageSize: record.defaultPageSize,
    options: {
      supportedDateFormats: SUPPORTED_DATE_FORMATS,
      supportedPageSizes: SUPPORTED_PAGE_SIZES,
    },
  };
};

const validateBooleanField = (value, fieldName) => {
  if (typeof value !== 'boolean') {
    throw new AppError(`${fieldName} must be a boolean value.`, 400);
  }
  return value;
};

const validateIntRange = (value, min, max, fieldName) => {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new AppError(`${fieldName} must be a whole number between ${min} and ${max}.`, 400);
  }
  return num;
};

const validateSettingsPayload = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Invalid settings payload.', 400);
  }

  // Reject any attempt to switch away from fixed INR currency
  if (
    (payload.currencyCode !== undefined && payload.currencyCode !== FIXED_CURRENCY.code) ||
    (payload.currencySymbol !== undefined && payload.currencySymbol !== FIXED_CURRENCY.symbol) ||
    (payload.currencyLocale !== undefined && payload.currencyLocale !== FIXED_CURRENCY.locale)
  ) {
    throw new AppError(
      'Currency is fixed to INR (₹ / en-IN) and cannot be changed.',
      400
    );
  }

  const data = {};

  if (payload.companyName !== undefined) {
    data.companyName = normalizeRequiredString(payload.companyName, 150, 'Company name');
  }

  if (payload.companyEmail !== undefined) {
    if (payload.companyEmail === null || String(payload.companyEmail).trim() === '') {
      data.companyEmail = null;
    } else {
      data.companyEmail = validateEmail(payload.companyEmail, 'Company email');
    }
  }

  if (payload.companyPhone !== undefined) {
    if (payload.companyPhone === null || String(payload.companyPhone).trim() === '') {
      data.companyPhone = null;
    } else {
      data.companyPhone = validatePhone(payload.companyPhone, 'Company contact number');
    }
  }

  if (payload.companyAddress !== undefined) {
    data.companyAddress = normalizeOptionalString(
      payload.companyAddress,
      500,
      'Company address'
    );
  }

  if (payload.dateFormat !== undefined) {
    if (!SUPPORTED_DATE_FORMATS.includes(payload.dateFormat)) {
      throw new AppError(
        `Invalid date format. Allowed values: ${SUPPORTED_DATE_FORMATS.join(', ')}.`,
        400
      );
    }
    data.dateFormat = payload.dateFormat;
  }

  if (payload.notificationsEnabled !== undefined) {
    data.notificationsEnabled = validateBooleanField(
      payload.notificationsEnabled,
      'Notifications enabled'
    );
  }

  if (payload.reminderWindowDays !== undefined) {
    data.reminderWindowDays = validateIntRange(
      payload.reminderWindowDays,
      MIN_REMINDER_WINDOW_DAYS,
      MAX_REMINDER_WINDOW_DAYS,
      'Reminder window days'
    );
  }

  if (payload.schedulerIntervalMinutes !== undefined) {
    data.schedulerIntervalMinutes = validateIntRange(
      payload.schedulerIntervalMinutes,
      MIN_SCHEDULER_INTERVAL_MINUTES,
      MAX_SCHEDULER_INTERVAL_MINUTES,
      'Scheduler interval minutes'
    );
  }

  const categoryToggleFields = [
    ['enableLeadUpcomingReminders', 'Upcoming lead follow-up reminders'],
    ['enableLeadOverdueReminders', 'Overdue lead follow-up alerts'],
    ['enableProjectDeadlineReminders', 'Upcoming project deadline reminders'],
    ['enableTaskUpcomingReminders', 'Upcoming task due reminders'],
    ['enableTaskOverdueReminders', 'Overdue task alerts'],
  ];

  categoryToggleFields.forEach(([field, label]) => {
    if (payload[field] !== undefined) {
      data[field] = validateBooleanField(payload[field], label);
    }
  });

  if (payload.appTitle !== undefined) {
    data.appTitle = normalizeRequiredString(payload.appTitle, 80, 'Application title');
  }

  if (payload.defaultPageSize !== undefined) {
    const pageSize = Number(payload.defaultPageSize);
    if (!Number.isInteger(pageSize) || !SUPPORTED_PAGE_SIZES.includes(pageSize)) {
      throw new AppError(
        `Default page size must be one of: ${SUPPORTED_PAGE_SIZES.join(', ')}.`,
        400
      );
    }
    data.defaultPageSize = pageSize;
  }

  if (Object.keys(data).length === 0) {
    throw new AppError('At least one valid setting field must be provided.', 400);
  }

  return data;
};

const updateSettings = async (payload) => {
  const existing = await getOrInitSettingRecord();
  const data = validateSettingsPayload(payload);

  const updated = await prisma.systemSetting.update({
    where: { settingKey: SETTING_KEY },
    data,
    select: SETTINGS_SELECT,
  });

  const schedulerChanged =
    existing.notificationsEnabled !== updated.notificationsEnabled ||
    existing.schedulerIntervalMinutes !== updated.schedulerIntervalMinutes;

  return {
    settings: formatSettings(updated),
    schedulerChanged,
  };
};

const uploadCompanyLogo = async (file) => {
  const validated = validateUploadedLogoFile(file);
  const existing = await getOrInitSettingRecord();
  const oldLogoKey = existing.companyLogoKey;
  const newStorageKey = `company/${crypto.randomUUID()}${validated.extension}`;

  await storageService.saveFile({
    buffer: validated.buffer,
    storageKey: newStorageKey,
  });

  let updated;
  try {
    updated = await prisma.systemSetting.update({
      where: { settingKey: SETTING_KEY },
      data: { companyLogoKey: newStorageKey },
      select: SETTINGS_SELECT,
    });
  } catch (dbError) {
    // Roll back newly written file so the previous logo stays intact
    await storageService.deleteFile(newStorageKey);
    throw dbError;
  }

  if (oldLogoKey && oldLogoKey !== newStorageKey) {
    await storageService.deleteFile(oldLogoKey);
  }

  return formatSettings(updated);
};

const getCompanyLogoStream = async () => {
  const setting = await getOrInitSettingRecord();
  if (!setting.companyLogoKey) {
    throw new AppError('Company logo has not been uploaded.', 404);
  }

  const exists = await storageService.fileExists(setting.companyLogoKey);
  if (!exists) {
    throw new AppError('Company logo file is missing from storage.', 404);
  }

  const ext = path.extname(setting.companyLogoKey).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';

  return {
    mimeType,
    fileName: `company-logo${ext || '.png'}`,
    stream: storageService.createReadStream(setting.companyLogoKey),
  };
};

const deleteCompanyLogo = async () => {
  const existing = await getOrInitSettingRecord();
  const oldLogoKey = existing.companyLogoKey;

  if (!oldLogoKey) {
    return formatSettings(existing);
  }

  const updated = await prisma.systemSetting.update({
    where: { settingKey: SETTING_KEY },
    data: { companyLogoKey: null },
    select: SETTINGS_SELECT,
  });

  await storageService.deleteFile(oldLogoKey);
  return formatSettings(updated);
};

module.exports = {
  getOrInitSettingRecord,
  getSettings,
  getClientConfig,
  updateSettings,
  uploadCompanyLogo,
  getCompanyLogoStream,
  deleteCompanyLogo,
};
