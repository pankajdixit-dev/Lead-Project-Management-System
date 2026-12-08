const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/jwt');
const { buildUserPermissions } = require('../middleware/authMiddleware');
const { normalizeRequiredString, validateEmail } = require('../utils/validators');

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  deactivatedAt: true,
  phone: true,
  designation: true,
  canCreateLeads: true,
  canEditLeads: true,
  canDeleteLeads: true,
  canConvertLeads: true,
  canCreateProjects: true,
  canEditProjects: true,
  canDeleteProjects: true,
  canManageTasks: true,
  canManageActivities: true,
  canUploadAttachments: true,
  canDeleteAttachments: true,
  canExportData: true,
  createdAt: true,
  updatedAt: true,
};

const toSafeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  deactivatedAt: user.deactivatedAt || null,
  phone: user.phone || null,
  designation: user.designation || null,
  permissions: buildUserPermissions(user),
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const signUserToken = (user) =>
  signToken({
    id: user.id,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

const loginAdmin = async ({ email, password }) => {
  if (!email || typeof email !== 'string' || !email.trim()) {
    throw new AppError('Email address is required.', 400);
  }

  if (!password || typeof password !== 'string') {
    throw new AppError('Password is required.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError(
      'Your account has been deactivated. Please contact your administrator.',
      403
    );
  }

  const token = signUserToken(user);
  return { token, user: toSafeUser(user) };
};

const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (!user.isActive) {
    throw new AppError(
      'Your account has been deactivated. Please contact your administrator.',
      401
    );
  }

  return toSafeUser(user);
};

const updateAdminProfile = async (userId, payload = {}) => {
  const name = normalizeRequiredString(payload.name, 120, 'Name');
  const email = validateEmail(payload.email, 'Email address');

  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, isActive: true },
  });
  if (!existing) {
    throw new AppError('User not found.', 404);
  }
  if (!existing.isActive) {
    throw new AppError('Account is deactivated.', 401);
  }

  const conflictingUser = await prisma.user.findFirst({
    where: {
      email,
      id: { not: userId },
    },
    select: { id: true },
  });
  if (conflictingUser) {
    throw new AppError('Email address is already in use by another account.', 409);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { name, email },
    select: {
      ...USER_PUBLIC_SELECT,
      tokenVersion: true,
    },
  });

  return {
    token: signUserToken(updated),
    user: toSafeUser(updated),
  };
};

const changeAdminPassword = async (userId, payload = {}) => {
  const { currentPassword, newPassword, confirmPassword } = payload;

  if (!currentPassword || typeof currentPassword !== 'string') {
    throw new AppError('Current password is required.', 400);
  }

  if (!newPassword || typeof newPassword !== 'string') {
    throw new AppError('New password is required.', 400);
  }

  if (newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters long.', 400);
  }

  if (newPassword.length > 128) {
    throw new AppError('New password must not exceed 128 characters.', 400);
  }

  if (newPassword !== confirmPassword) {
    throw new AppError('New password and confirm password do not match.', 400);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...USER_PUBLIC_SELECT,
      password: true,
      tokenVersion: true,
    },
  });

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated.', 401);
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.password);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 400);
  }

  if (currentPassword === newPassword) {
    throw new AppError('New password must be different from your current password.', 400);
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      password: hashedPassword,
      tokenVersion: { increment: 1 },
    },
    select: {
      ...USER_PUBLIC_SELECT,
      tokenVersion: true,
    },
  });

  return {
    token: signUserToken(updated),
    user: toSafeUser(updated),
  };
};

module.exports = {
  USER_PUBLIC_SELECT,
  toSafeUser,
  loginAdmin,
  getCurrentUser,
  updateAdminProfile,
  changeAdminPassword,
};
