const AppError = require('./AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s\-()]{5,28}$/;

const parsePositiveInt = (value, fieldName = 'ID') => {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`Invalid ${fieldName}.`, 400);
  }
  return num;
};

const normalizeOptionalString = (value, maxLen = 150, fieldName = 'Field') => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new AppError(`${fieldName} must be a string.`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) {
    throw new AppError(`${fieldName} must not exceed ${maxLen} characters.`, 400);
  }
  return trimmed;
};

const normalizeRequiredString = (value, maxLen, fieldName) => {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`${fieldName} is required.`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLen) {
    throw new AppError(`${fieldName} must not exceed ${maxLen} characters.`, 400);
  }
  return trimmed;
};

const validateEmail = (value, fieldName = 'Email address') => {
  const email = normalizeRequiredString(value, 255, fieldName).toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new AppError(`Please provide a valid ${fieldName.toLowerCase()}.`, 400);
  }
  return email;
};

const validatePhone = (value, fieldName = 'Phone number') => {
  const phone = normalizeRequiredString(value, 30, fieldName);
  if (!PHONE_REGEX.test(phone)) {
    throw new AppError(`Please provide a valid ${fieldName.toLowerCase()}.`, 400);
  }
  return phone;
};

const parseOptionalBudget = (value, fieldName = 'Budget') => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`${fieldName} must be a non-negative number.`, 400);
  }
  return num;
};

const parseOptionalDate = (value, fieldName = 'Date') => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(`Invalid ${fieldName.toLowerCase()} format.`, 400);
  }
  return date;
};

const getUtcStartOfToday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

module.exports = {
  parsePositiveInt,
  normalizeOptionalString,
  normalizeRequiredString,
  validateEmail,
  validatePhone,
  parseOptionalBudget,
  parseOptionalDate,
  getUtcStartOfToday,
};
