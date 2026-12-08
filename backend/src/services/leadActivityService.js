const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { ACTIVITY_TYPES } = require('../utils/constants');
const { assertRecordAccess, USER_AUDIT_SELECT } = require('../utils/accessControl');
const {
  parsePositiveInt,
  normalizeOptionalString,
  normalizeRequiredString,
  parseOptionalDate,
} = require('../utils/validators');

const USER_SUMMARY_SELECT = USER_AUDIT_SELECT;

const ACTIVITY_INCLUDE = {
  user: { select: USER_SUMMARY_SELECT },
  updatedBy: { select: USER_SUMMARY_SELECT },
};

const datesMatch = (a, b) => {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return new Date(a).getTime() === new Date(b).getTime();
};

const validateActivityPayload = (payload, isUpdate = false) => {
  if (!payload || typeof payload !== 'object') {
    throw new AppError('Request payload is required.', 400);
  }

  const data = {};

  if (!isUpdate || payload.type !== undefined) {
    if (typeof payload.type !== 'string' || !payload.type.trim()) {
      throw new AppError('Activity type is required.', 400);
    }
    const normalizedType = payload.type.trim().toUpperCase();
    if (!ACTIVITY_TYPES.includes(normalizedType)) {
      throw new AppError(
        `Invalid activity type. Allowed values: ${ACTIVITY_TYPES.join(', ')}.`,
        400
      );
    }
    data.type = normalizedType;
  }

  if (!isUpdate || payload.title !== undefined) {
    data.title = normalizeRequiredString(payload.title, 200, 'Activity title');
  }

  if (payload.description !== undefined) {
    data.description = normalizeOptionalString(
      payload.description,
      5000,
      'Description / Notes'
    );
  }

  if (!isUpdate || payload.activityDate !== undefined) {
    if (!isUpdate && (payload.activityDate === undefined || payload.activityDate === null || payload.activityDate === '')) {
      data.activityDate = new Date();
    } else {
      const parsedDate = parseOptionalDate(payload.activityDate, 'Activity date');
      if (!parsedDate) {
        throw new AppError('Activity date is required.', 400);
      }
      data.activityDate = parsedDate;
    }
  }

  if (payload.nextFollowUpDate !== undefined) {
    data.nextFollowUpDate = parseOptionalDate(
      payload.nextFollowUpDate,
      'Next follow-up date'
    );
  }

  if (isUpdate && Object.keys(data).length === 0) {
    throw new AppError('At least one field must be provided to update the activity.', 400);
  }

  return data;
};

const ensureLeadAccess = async (tx, leadId, user = null) => {
  const lead = await tx.lead.findUnique({
    where: { id: leadId },
    select: { id: true, followUpDate: true, assignedToId: true },
  });
  if (user) {
    assertRecordAccess(lead, user, 'Lead');
  } else if (!lead) {
    throw new AppError('Lead not found.', 404);
  }
  return lead;
};

const findActivityForLead = async (tx, leadId, activityId) => {
  const activity = await tx.leadActivity.findUnique({
    where: { id: activityId },
    include: ACTIVITY_INCLUDE,
  });

  if (!activity || activity.leadId !== leadId) {
    throw new AppError('Lead activity not found.', 404);
  }

  return activity;
};

const getLatestActivityFollowUpDate = async (tx, leadId) => {
  const latestWithFollowUp = await tx.leadActivity.findFirst({
    where: {
      leadId,
      nextFollowUpDate: { not: null },
    },
    orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }],
    select: { nextFollowUpDate: true },
  });

  return latestWithFollowUp ? latestWithFollowUp.nextFollowUpDate : null;
};

const listActivitiesForLead = async (rawLeadId, user = null) => {
  const leadId = parsePositiveInt(rawLeadId, 'lead ID');
  await ensureLeadAccess(prisma, leadId, user);

  const activities = await prisma.leadActivity.findMany({
    where: { leadId },
    orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }],
    include: ACTIVITY_INCLUDE,
  });

  return activities;
};

const getActivityById = async (rawLeadId, rawActivityId, user = null) => {
  const leadId = parsePositiveInt(rawLeadId, 'lead ID');
  const activityId = parsePositiveInt(rawActivityId, 'activity ID');

  await ensureLeadAccess(prisma, leadId, user);
  return findActivityForLead(prisma, leadId, activityId);
};

const createActivity = async (rawLeadId, userOrId, payload) => {
  const leadId = parsePositiveInt(rawLeadId, 'lead ID');
  const user = userOrId && typeof userOrId === 'object' ? userOrId : null;
  const actorUserId = user ? user.id : userOrId || null;
  const data = validateActivityPayload(payload, false);

  return prisma.$transaction(async (tx) => {
    const lead = await ensureLeadAccess(tx, leadId, user);

    const activity = await tx.leadActivity.create({
      data: {
        ...data,
        leadId,
        userId: actorUserId,
      },
      include: ACTIVITY_INCLUDE,
    });

    let updatedFollowUpDate = lead.followUpDate;
    if (data.nextFollowUpDate) {
      const latestFollowUp = await getLatestActivityFollowUpDate(tx, leadId);
      const nextDateToSync = latestFollowUp || data.nextFollowUpDate;
      const updatedLead = await tx.lead.update({
        where: { id: leadId },
        data: {
          followUpDate: nextDateToSync,
          ...(actorUserId ? { updatedById: actorUserId } : {}),
        },
        select: { followUpDate: true },
      });
      updatedFollowUpDate = updatedLead.followUpDate;
    }

    return {
      activity,
      leadFollowUpDate: updatedFollowUpDate,
    };
  });
};

const updateActivity = async (rawLeadId, rawActivityId, user, payload) => {
  const leadId = parsePositiveInt(rawLeadId, 'lead ID');
  const activityId = parsePositiveInt(rawActivityId, 'activity ID');
  const actorUser = user && typeof user === 'object' ? user : null;
  const data = validateActivityPayload(payload, true);

  return prisma.$transaction(async (tx) => {
    const lead = await ensureLeadAccess(tx, leadId, actorUser);
    const existing = await findActivityForLead(tx, leadId, activityId);

    const updatedActivity = await tx.leadActivity.update({
      where: { id: activityId },
      data: {
        ...data,
        ...(actorUser?.id ? { updatedById: actorUser.id } : {}),
      },
      include: ACTIVITY_INCLUDE,
    });

    let updatedFollowUpDate = lead.followUpDate;

    if (data.nextFollowUpDate !== undefined) {
      const hadOwnedLeadFollowUp =
        existing.nextFollowUpDate !== null &&
        datesMatch(existing.nextFollowUpDate, lead.followUpDate);

      if (data.nextFollowUpDate !== null) {
        const latestFollowUp = await getLatestActivityFollowUpDate(tx, leadId);
        // Sync if this activity is the latest with a follow-up date, or if it previously owned lead.followUpDate.
        if (
          hadOwnedLeadFollowUp ||
          !lead.followUpDate ||
          datesMatch(latestFollowUp, data.nextFollowUpDate)
        ) {
          const updatedLead = await tx.lead.update({
            where: { id: leadId },
            data: {
              followUpDate: latestFollowUp || data.nextFollowUpDate,
              ...(actorUser?.id ? { updatedById: actorUser.id } : {}),
            },
            select: { followUpDate: true },
          });
          updatedFollowUpDate = updatedLead.followUpDate;
        }
      } else if (hadOwnedLeadFollowUp) {
        // Only fall back/clear if Lead.followUpDate came from this activity, never clobbering manual dates.
        const fallbackFollowUp = await getLatestActivityFollowUpDate(tx, leadId);
        const updatedLead = await tx.lead.update({
          where: { id: leadId },
          data: {
            followUpDate: fallbackFollowUp,
            ...(actorUser?.id ? { updatedById: actorUser.id } : {}),
          },
          select: { followUpDate: true },
        });
        updatedFollowUpDate = updatedLead.followUpDate;
      }
    }

    return {
      activity: updatedActivity,
      leadFollowUpDate: updatedFollowUpDate,
    };
  });
};

const deleteActivity = async (rawLeadId, rawActivityId, user = null) => {
  const leadId = parsePositiveInt(rawLeadId, 'lead ID');
  const activityId = parsePositiveInt(rawActivityId, 'activity ID');

  return prisma.$transaction(async (tx) => {
    const lead = await ensureLeadAccess(tx, leadId, user);
    const existing = await findActivityForLead(tx, leadId, activityId);

    await tx.leadActivity.delete({ where: { id: activityId } });

    let updatedFollowUpDate = lead.followUpDate;
    const hadOwnedLeadFollowUp =
      existing.nextFollowUpDate !== null &&
      datesMatch(existing.nextFollowUpDate, lead.followUpDate);

    if (hadOwnedLeadFollowUp) {
      const fallbackFollowUp = await getLatestActivityFollowUpDate(tx, leadId);
      const updatedLead = await tx.lead.update({
        where: { id: leadId },
        data: {
          followUpDate: fallbackFollowUp,
          ...(user?.id ? { updatedById: user.id } : {}),
        },
        select: { followUpDate: true },
      });
      updatedFollowUpDate = updatedLead.followUpDate;
    }

    return {
      id: activityId,
      leadFollowUpDate: updatedFollowUpDate,
    };
  });
};

module.exports = {
  listActivitiesForLead,
  getActivityById,
  createActivity,
  updateActivity,
  deleteActivity,
};
