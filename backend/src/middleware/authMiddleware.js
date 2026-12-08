const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/jwt');
const { EMPLOYEE_PERMISSION_KEYS } = require('../utils/constants');

const buildUserPermissions = (user) => {
  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN';
  const permissions = {};
  EMPLOYEE_PERMISSION_KEYS.forEach((key) => {
    permissions[key] = isAdmin ? true : Boolean(user?.[key]);
  });
  return permissions;
};

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required. Please provide a Bearer token.', 401));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new AppError('Authentication token is missing.', 401));
    }

    const decoded = verifyToken(token);

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        deactivatedAt: true,
        phone: true,
        designation: true,
        tokenVersion: true,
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
      },
    });

    if (!user) {
      return next(new AppError('User belonging to this token no longer exists.', 401));
    }

    if (!user.isActive) {
      return next(
        new AppError('Your account has been deactivated. Please contact your administrator.', 401)
      );
    }

    if (
      (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) ||
      (user.tokenVersion > 1 && decoded.tokenVersion !== user.tokenVersion)
    ) {
      return next(
        new AppError('Your session has expired. Please log in again.', 401)
      );
    }

    const { tokenVersion: _tv, ...rest } = user;
    req.user = {
      ...rest,
      permissions: buildUserPermissions(user),
    };
    next();
  } catch (error) {
    next(error);
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (String(req.user.role || '').toUpperCase() !== 'ADMIN') {
    return next(new AppError('Admin privileges are required for this action.', 403));
  }
  return next();
};

const requirePermission = (permissionKey) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (String(req.user.role || '').toUpperCase() === 'ADMIN') {
    return next();
  }
  if (!req.user.permissions?.[permissionKey]) {
    return next(new AppError(`Permission denied: missing "${permissionKey}" access.`, 403));
  }
  return next();
};

module.exports = {
  protect,
  requireAdmin,
  requirePermission,
  buildUserPermissions,
};
