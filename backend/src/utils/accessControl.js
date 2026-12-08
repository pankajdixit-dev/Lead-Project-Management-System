const prisma = require('../config/db');
const AppError = require('./AppError');
const { parsePositiveInt } = require('./validators');

const ASSIGNEE_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  designation: true,
  isActive: true,
};

const USER_AUDIT_SELECT = {
  id: true,
  name: true,
  email: true,
};

const isAdminUser = (user) => String(user?.role || '').toUpperCase() === 'ADMIN';

const getAccessScopeWhere = (user, rawAssignedToId = undefined) => {
  if (!user || !user.id) {
    throw new AppError('Authentication required.', 401);
  }

  if (!isAdminUser(user)) {
    return { assignedToId: user.id };
  }

  if (
    rawAssignedToId === undefined ||
    rawAssignedToId === null ||
    String(rawAssignedToId).trim() === '' ||
    String(rawAssignedToId).trim().toLowerCase() === 'all'
  ) {
    return {};
  }

  const normalized = String(rawAssignedToId).trim().toLowerCase();
  if (normalized === 'unassigned' || normalized === 'null' || normalized === '0') {
    return { assignedToId: null };
  }

  const parsedId = parsePositiveInt(rawAssignedToId, 'assignedToId');
  return { assignedToId: parsedId };
};

const combineWhereWithScope = (baseWhere = {}, scopeWhere = {}) => {
  const hasScope = scopeWhere && Object.keys(scopeWhere).length > 0;
  if (!hasScope) {
    return baseWhere;
  }

  const hasBase = baseWhere && Object.keys(baseWhere).length > 0;
  if (!hasBase) {
    return { ...scopeWhere };
  }

  return {
    AND: [scopeWhere, baseWhere],
  };
};

const assertRecordAccess = (record, user, resourceLabel = 'Record') => {
  if (!record) {
    throw new AppError(`${resourceLabel} not found.`, 404);
  }

  if (isAdminUser(user)) {
    return record;
  }

  if (!user?.id || record.assignedToId !== user.id) {
    throw new AppError(
      'Access denied. You do not have permission to access this resource.',
      403
    );
  }

  return record;
};

const resolveAssigneeIdForAdmin = async (rawAssignedToId, db = prisma) => {
  if (rawAssignedToId === undefined) {
    return undefined;
  }

  if (rawAssignedToId === null || rawAssignedToId === '') {
    return null;
  }

  const employeeId = parsePositiveInt(rawAssignedToId, 'assigned employee ID');
  const assignee = await db.user.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  });

  if (!assignee) {
    throw new AppError('Assigned employee not found.', 404);
  }

  if (String(assignee.role || '').toUpperCase() !== 'EMPLOYEE') {
    throw new AppError('Records can only be assigned to active employee accounts.', 400);
  }

  if (!assignee.isActive) {
    throw new AppError('Cannot assign record to a deactivated employee.', 400);
  }

  return assignee.id;
};

const resolveAssigneeOnCreate = async (payload, user, db = prisma) => {
  if (!user || !user.id) {
    throw new AppError('Authentication required.', 401);
  }

  if (isAdminUser(user)) {
    if (payload?.assignedToId === undefined) {
      return null;
    }
    return resolveAssigneeIdForAdmin(payload.assignedToId, db);
  }

  if (
    payload?.assignedToId !== undefined &&
    payload?.assignedToId !== null &&
    payload?.assignedToId !== '' &&
    Number(payload.assignedToId) !== user.id
  ) {
    throw new AppError('Only administrators can assign records to other users.', 403);
  }

  return user.id;
};

const resolveAssigneeOnUpdate = async (payload, existingRecord, user, db = prisma) => {
  if (payload?.assignedToId === undefined) {
    return undefined;
  }

  if (isAdminUser(user)) {
    return resolveAssigneeIdForAdmin(payload.assignedToId, db);
  }

  const normalized =
    payload.assignedToId === null || payload.assignedToId === ''
      ? null
      : Number(payload.assignedToId);

  if (normalized !== existingRecord.assignedToId) {
    throw new AppError('Only administrators can reassign records.', 403);
  }

  return undefined;
};

module.exports = {
  ASSIGNEE_SELECT,
  USER_AUDIT_SELECT,
  isAdminUser,
  getAccessScopeWhere,
  combineWhereWithScope,
  assertRecordAccess,
  resolveAssigneeIdForAdmin,
  resolveAssigneeOnCreate,
  resolveAssigneeOnUpdate,
};
