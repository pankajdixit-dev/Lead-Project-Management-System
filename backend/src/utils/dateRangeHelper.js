const AppError = require('./AppError');
const { getUtcStartOfToday } = require('./validators');

const DATE_PRESETS = [
  'all',
  'today',
  'last_7_days',
  'last_30_days',
  'this_month',
  'this_year',
  'custom',
];

const parseStrictUtcDate = (raw, fieldName) => {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new AppError(`${fieldName} is required.`, 400);
  }
  const text = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) {
    throw new AppError(`Invalid ${fieldName} format. Use YYYY-MM-DD.`, 400);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new AppError(`Invalid ${fieldName} calendar date.`, 400);
  }
  return date;
};

const toUtcEndOfDay = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));

const formatUtcDateLabel = (date) => (date ? date.toISOString().slice(0, 10) : '');

const PRESET_LABELS = {
  all: 'All Time',
  today: 'Today',
  last_7_days: 'Last 7 Days',
  last_30_days: 'Last 30 Days',
  this_month: 'This Month',
  this_year: 'This Year',
  custom: 'Custom Range',
};

const resolveDateRange = (query = {}) => {
  const {
    datePreset = 'all',
    fromDate: rawFromDate = '',
    toDate: rawToDate = '',
  } = query;

  const preset = typeof datePreset === 'string' && datePreset.trim()
    ? datePreset.trim().toLowerCase()
    : 'all';

  if (!DATE_PRESETS.includes(preset)) {
    throw new AppError(
      `Invalid datePreset "${preset}". Allowed values: ${DATE_PRESETS.join(', ')}.`,
      400
    );
  }

  const todayStart = getUtcStartOfToday();
  const todayEnd = toUtcEndOfDay(todayStart);

  if (preset !== 'custom' && (rawFromDate || rawToDate)) {
    throw new AppError(
      'fromDate and toDate can only be used with datePreset="custom".',
      400
    );
  }

  if (preset === 'all') {
    return {
      preset: 'all',
      label: 'All Time',
      fromDate: null,
      toDate: null,
      fromDateIso: null,
      toDateIso: null,
      prismaRange: null,
    };
  }

  let start = null;
  let end = todayEnd;

  if (preset === 'today') {
    start = todayStart;
  } else if (preset === 'last_7_days') {
    start = new Date(todayStart);
    start.setUTCDate(start.getUTCDate() - 6);
  } else if (preset === 'last_30_days') {
    start = new Date(todayStart);
    start.setUTCDate(start.getUTCDate() - 29);
  } else if (preset === 'this_month') {
    start = new Date(Date.UTC(todayStart.getUTCFullYear(), todayStart.getUTCMonth(), 1));
    end = new Date(
      Date.UTC(todayStart.getUTCFullYear(), todayStart.getUTCMonth() + 1, 0, 23, 59, 59, 999)
    );
  } else if (preset === 'this_year') {
    start = new Date(Date.UTC(todayStart.getUTCFullYear(), 0, 1));
    end = new Date(Date.UTC(todayStart.getUTCFullYear(), 11, 31, 23, 59, 59, 999));
  } else if (preset === 'custom') {
    if (!rawFromDate && !rawToDate) {
      throw new AppError('Please provide at least fromDate or toDate for custom date range.', 400);
    }
    start = rawFromDate ? parseStrictUtcDate(rawFromDate, 'fromDate') : null;
    end = rawToDate ? toUtcEndOfDay(parseStrictUtcDate(rawToDate, 'toDate')) : null;
    if (start && end && start > end) {
      throw new AppError('From Date cannot be later than To Date.', 400);
    }
  }

  const prismaRange = {};
  if (start) prismaRange.gte = start;
  if (end) prismaRange.lte = end;

  const fromLabel = start ? formatUtcDateLabel(start) : 'Beginning';
  const toLabel = end ? formatUtcDateLabel(end) : 'Present';

  return {
    preset,
    label: `${PRESET_LABELS[preset]} (${fromLabel} to ${toLabel})`,
    fromDate: start,
    toDate: end,
    fromDateIso: start ? formatUtcDateLabel(start) : null,
    toDateIso: end ? formatUtcDateLabel(end) : null,
    prismaRange,
  };
};

module.exports = {
  DATE_PRESETS,
  resolveDateRange,
  parseStrictUtcDate,
};
