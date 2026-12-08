const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const {
  DEFAULT_EMPLOYEE_PERMISSIONS,
  EMPLOYEE_PERMISSION_KEYS,
} = require('../utils/constants');
const { buildUserPermissions } = require('../middleware/authMiddleware');
const {
  normalizeOptionalString,
  normalizeRequiredString,
  parsePositiveInt,
  validateEmail,
  validatePhone,
} = require('../utils/validators');

const ALLOWED_SORT_FIELDS = ['name', 'email', 'createdAt', 'isActive'];

const EMPLOYEE_SELECT = {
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
  _count: {
    select: {
      assignedLeads: true,
      assignedProjects: true,
      assignedTasks: true,
    },
  },
};

const formatEmployee = (user) => {
  if (!user) return null;
  const counts = user._count || {
    assignedLeads: 0,
    assignedProjects: 0,
    assignedTasks: 0,
  };

  return {
    id: user.id,
    employeeCode: `EMP-${String(user.id).padStart(4, '0')}`,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    deactivatedAt: user.deactivatedAt || null,
    phone: user.phone || null,
    designation: user.designation || null,
    permissions: buildUserPermissions(user),
    assignmentCounts: counts,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

const extractPermissionsPayload = (payload, isCreate = false) => {
  const source =
    payload.permissions && typeof payload.permissions === 'object' && !Array.isArray(payload.permissions)
      ? { ...payload, ...payload.permissions }
      : payload;

  const data = {};
  EMPLOYEE_PERMISSION_KEYS.forEach((key) => {
    if (source[key] !== undefined) {
      if (typeof source[key] !== 'boolean') {
        throw new AppError(`Permission "${key}" must be a boolean value.`, 400);
      }
      data[key] = source[key];
    } else if (isCreate) {
      data[key] = DEFAULT_EMPLOYEE_PERMISSIONS[key];
    }
  });
  return data;
};

const ensureEmployeeTarget = async (rawId) => {
  const id = parsePositiveInt(rawId, 'employee ID');
  const existing = await prisma.user.findUnique({
    where: { id },
    select: EMPLOYEE_SELECT,
  });

  if (!existing) {
    throw new AppError('Employee not found.', 404);
  }

  if (String(existing.role || '').toUpperCase() !== 'EMPLOYEE') {
    throw new AppError(
      'Administrator accounts cannot be viewed or modified via employee management.',
      403
    );
  }

  return existing;
};

const listEmployees = async (query = {}) => {
  const {
    search = '',
    status = 'all',
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = 1,
    limit = 10,
  } = query;

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));

  const where = { role: 'EMPLOYEE' };

  const normalizedStatus = typeof status === 'string' ? status.trim().toLowerCase() : 'all';
  if (normalizedStatus === 'active') {
    where.isActive = true;
  } else if (normalizedStatus === 'inactive') {
    where.isActive = false;
  } else if (normalizedStatus !== 'all' && normalizedStatus !== '') {
    throw new AppError('Invalid status filter. Allowed values: all, active, inactive.', 400);
  }

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim();
    where.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { email: { contains: term, mode: 'insensitive' } },
      { phone: { contains: term, mode: 'insensitive' } },
      { designation: { contains: term, mode: 'insensitive' } },
    ];
  }

  const resolvedSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const resolvedSortOrder = sortOrder === 'asc' ? 'asc' : 'desc';

  const [total, rows, activeCount, inactiveCount] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ [resolvedSortBy]: resolvedSortOrder }, { id: 'desc' }],
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      select: EMPLOYEE_SELECT,
    }),
    prisma.user.count({ where: { role: 'EMPLOYEE', isActive: true } }),
    prisma.user.count({ where: { role: 'EMPLOYEE', isActive: false } }),
  ]);

  return {
    employees: rows.map(formatEmployee),
    summary: {
      totalEmployees: activeCount + inactiveCount,
      activeEmployees: activeCount,
      inactiveEmployees: inactiveCount,
    },
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
};

const getEmployeeOptions = async () => {
  const employees = await prisma.user.findMany({
    where: { role: 'EMPLOYEE', isActive: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      email: true,
      designation: true,
    },
  });

  return employees.map((emp) => ({
    ...emp,
    employeeCode: `EMP-${String(emp.id).padStart(4, '0')}`,
  }));
};

const getEmployeeById = async (rawId) => {
  const existing = await ensureEmployeeTarget(rawId);
  return formatEmployee(existing);
};

const createEmployee = async (payload = {}) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request payload is required.', 400);
  }

  if (payload.role !== undefined && String(payload.role).toUpperCase() !== 'EMPLOYEE') {
    throw new AppError('Employee accounts must have role EMPLOYEE.', 400);
  }

  const name = normalizeRequiredString(payload.name, 120, 'Employee name');
  const email = validateEmail(payload.email, 'Email address');

  if (!payload.password || typeof payload.password !== 'string') {
    throw new AppError('Password is required.', 400);
  }
  if (payload.password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }
  if (payload.password.length > 128) {
    throw new AppError('Password must not exceed 128 characters.', 400);
  }

  let phone = null;
  if (payload.phone !== undefined && payload.phone !== null && String(payload.phone).trim() !== '') {
    phone = validatePhone(payload.phone, 'Phone number');
  }

  const designation = normalizeOptionalString(payload.designation, 100, 'Designation') ?? null;

  let isActive = true;
  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== 'boolean') {
      throw new AppError('isActive must be a boolean value.', 400);
    }
    isActive = payload.isActive;
  }

  const permissionData = extractPermissionsPayload(payload, true);

  const duplicateEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (duplicateEmail) {
    throw new AppError('An account with this email address already exists.', 409);
  }

  const hashedPassword = await bcrypt.hash(payload.password, 12);

  const created = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: 'EMPLOYEE',
      isActive,
      deactivatedAt: isActive ? null : new Date(),
      phone,
      designation,
      ...permissionData,
    },
    select: EMPLOYEE_SELECT,
  });

  return formatEmployee(created);
};

const updateEmployee = async (rawId, payload = {}) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request payload is required.', 400);
  }

  const existing = await ensureEmployeeTarget(rawId);

  if (payload.role !== undefined && String(payload.role).toUpperCase() !== 'EMPLOYEE') {
    throw new AppError('Employee role cannot be changed.', 400);
  }

  if (payload.password !== undefined) {
    throw new AppError('Use the password reset endpoint to update an employee password.', 400);
  }

  const data = {};

  if (payload.name !== undefined) {
    data.name = normalizeRequiredString(payload.name, 120, 'Employee name');
  }

  if (payload.email !== undefined) {
    const email = validateEmail(payload.email, 'Email address');
    if (email !== existing.email) {
      const conflict = await prisma.user.findFirst({
        where: { email, id: { not: existing.id } },
        select: { id: true },
      });
      if (conflict) {
        throw new AppError('An account with this email address already exists.', 409);
      }
    }
    data.email = email;
  }

  if (payload.phone !== undefined) {
    if (payload.phone === null || String(payload.phone).trim() === '') {
      data.phone = null;
    } else {
      data.phone = validatePhone(payload.phone, 'Phone number');
    }
  }

  if (payload.designation !== undefined) {
    data.designation = normalizeOptionalString(payload.designation, 100, 'Designation');
  }

  const permissionUpdates = extractPermissionsPayload(payload, false);
  Object.assign(data, permissionUpdates);

  if (Object.keys(data).length === 0) {
    throw new AppError('At least one valid field must be provided to update the employee.', 400);
  }

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data,
    select: EMPLOYEE_SELECT,
  });

  return formatEmployee(updated);
};

const updateEmployeeStatus = async (rawId, payload = {}) => {
  const existing = await ensureEmployeeTarget(rawId);

  if (typeof payload.isActive !== 'boolean') {
    throw new AppError('isActive must be a boolean value.', 400);
  }

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: {
      isActive: payload.isActive,
      deactivatedAt: payload.isActive ? null : new Date(),
      tokenVersion: { increment: 1 },
    },
    select: EMPLOYEE_SELECT,
  });

  return formatEmployee(updated);
};

const resetEmployeePassword = async (rawId, payload = {}) => {
  const existing = await ensureEmployeeTarget(rawId);
  const { newPassword, confirmPassword } = payload || {};

  if (!newPassword || typeof newPassword !== 'string') {
    throw new AppError('New password is required.', 400);
  }
  if (newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters long.', 400);
  }
  if (newPassword.length > 128) {
    throw new AppError('New password must not exceed 128 characters.', 400);
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw new AppError('New password and confirm password do not match.', 400);
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: {
      password: hashedPassword,
      tokenVersion: { increment: 1 },
    },
    select: EMPLOYEE_SELECT,
  });

  return formatEmployee(updated);
};

module.exports = {
  listEmployees,
  getEmployeeOptions,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  resetEmployeePassword,
};
