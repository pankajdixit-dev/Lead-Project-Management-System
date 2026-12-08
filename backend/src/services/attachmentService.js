const crypto = require('node:crypto');
const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { PREVIEWABLE_ATTACHMENT_EXTENSIONS } = require('../utils/constants');
const { assertRecordAccess, isAdminUser } = require('../utils/accessControl');
const { validateUploadedFile } = require('../utils/fileValidation');
const { parsePositiveInt } = require('../utils/validators');
const storageService = require('./storageService');

const UPLOADER_SELECT = {
  id: true,
  name: true,
  email: true,
};

const formatAttachment = (attachment) => {
  if (!attachment) return null;
  return {
    ...attachment,
    isPreviewable: PREVIEWABLE_ATTACHMENT_EXTENSIONS.includes(attachment.extension),
  };
};

const ensureParentAccess = async (entityType, entityId, user = null) => {
  if (entityType === 'LEAD') {
    const lead = await prisma.lead.findUnique({
      where: { id: entityId },
      select: { id: true, assignedToId: true },
    });
    if (user) {
      assertRecordAccess(lead, user, 'Lead');
    } else if (!lead) {
      throw new AppError('Lead not found.', 404);
    }
    return;
  }

  if (entityType === 'PROJECT') {
    const project = await prisma.project.findUnique({
      where: { id: entityId },
      select: { id: true, assignedToId: true },
    });
    if (user) {
      assertRecordAccess(project, user, 'Project');
    } else if (!project) {
      throw new AppError('Project not found.', 404);
    }
    return;
  }

  throw new AppError('Invalid attachment target entity.', 400);
};

const ensureAttachmentAccess = (attachment, user = null) => {
  if (!attachment) {
    throw new AppError('Attachment not found.', 404);
  }

  if (!user || isAdminUser(user)) {
    return;
  }

  if (attachment.leadId && attachment.lead) {
    assertRecordAccess(attachment.lead, user, 'Attachment');
    return;
  }

  if (attachment.projectId && attachment.project) {
    assertRecordAccess(attachment.project, user, 'Attachment');
    return;
  }

  throw new AppError(
    'Access denied. You do not have permission to access this resource.',
    403
  );
};

const listAttachments = async (entityType, rawEntityId, user = null) => {
  const entityId = parsePositiveInt(
    rawEntityId,
    entityType === 'LEAD' ? 'lead ID' : 'project ID'
  );
  await ensureParentAccess(entityType, entityId, user);

  const where = entityType === 'LEAD' ? { leadId: entityId } : { projectId: entityId };
  const rows = await prisma.attachment.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: {
      uploadedBy: { select: UPLOADER_SELECT },
    },
  });

  return rows.map(formatAttachment);
};

const uploadAttachments = async (entityType, rawEntityId, userOrId, files = []) => {
  const entityId = parsePositiveInt(
    rawEntityId,
    entityType === 'LEAD' ? 'lead ID' : 'project ID'
  );
  const user = userOrId && typeof userOrId === 'object' ? userOrId : null;
  const actorUserId = user ? user.id : userOrId || null;

  await ensureParentAccess(entityType, entityId, user);

  if (!Array.isArray(files) || files.length === 0) {
    throw new AppError('Please select at least one file to upload.', 400);
  }

  // Validate all files (extension, MIME, size, magic bytes, DOCX archive) before writing to disk.
  const validatedFiles = files.map(validateUploadedFile);
  const folderPrefix = entityType === 'LEAD' ? `leads/${entityId}` : `projects/${entityId}`;

  const preparedRecords = validatedFiles.map((file) => {
    const storedName = `${crypto.randomUUID()}${file.extension}`;
    const storageKey = `${folderPrefix}/${storedName}`;
    return {
      ...file,
      storedName,
      storageKey,
    };
  });

  const writtenKeys = [];

  try {
    for (const item of preparedRecords) {
      await storageService.saveFile({
        buffer: item.buffer,
        storageKey: item.storageKey,
      });
      writtenKeys.push(item.storageKey);
    }

    const createdAttachments = await prisma.$transaction(async (tx) => {
      const created = [];
      for (const item of preparedRecords) {
        const row = await tx.attachment.create({
          data: {
            originalName: item.originalName,
            storedName: item.storedName,
            mimeType: item.mimeType,
            extension: item.extension,
            sizeBytes: item.sizeBytes,
            storageProvider: 'LOCAL',
            storageKey: item.storageKey,
            leadId: entityType === 'LEAD' ? entityId : null,
            projectId: entityType === 'PROJECT' ? entityId : null,
            uploadedById: actorUserId,
          },
          include: {
            uploadedBy: { select: UPLOADER_SELECT },
          },
        });
        created.push(row);
      }
      return created;
    });

    return createdAttachments.map(formatAttachment);
  } catch (error) {
    if (writtenKeys.length > 0) {
      await Promise.allSettled(writtenKeys.map((key) => storageService.deleteFile(key)));
    }
    throw error;
  }
};

const getAttachmentStream = async (rawAttachmentId, { inline = false, user = null } = {}) => {
  const id = parsePositiveInt(rawAttachmentId, 'attachment ID');
  const attachment = await prisma.attachment.findUnique({
    where: { id },
    include: {
      lead: { select: { id: true, assignedToId: true } },
      project: { select: { id: true, assignedToId: true } },
    },
  });

  ensureAttachmentAccess(attachment, user);

  if (inline && !PREVIEWABLE_ATTACHMENT_EXTENSIONS.includes(attachment.extension)) {
    throw new AppError(
      'Inline preview is only supported for PDF, JPG, JPEG, and PNG files.',
      400
    );
  }

  const exists = await storageService.fileExists(attachment.storageKey);
  if (!exists) {
    throw new AppError('Attached file is missing from storage.', 404);
  }

  const { lead: _lead, project: _project, ...plainAttachment } = attachment;

  return {
    attachment: formatAttachment(plainAttachment),
    stream: storageService.createReadStream(attachment.storageKey),
  };
};

const deleteAttachment = async (rawAttachmentId, user = null) => {
  const id = parsePositiveInt(rawAttachmentId, 'attachment ID');
  const existing = await prisma.attachment.findUnique({
    where: { id },
    include: {
      lead: { select: { id: true, assignedToId: true } },
      project: { select: { id: true, assignedToId: true } },
    },
  });

  ensureAttachmentAccess(existing, user);

  await prisma.attachment.delete({ where: { id } });
  await storageService.deleteFile(existing.storageKey);

  return { id };
};

const cleanupStorageKeys = async (storageKeys = []) => {
  if (!Array.isArray(storageKeys) || storageKeys.length === 0) return;
  await Promise.allSettled(storageKeys.map((key) => storageService.deleteFile(key)));
};

module.exports = {
  listAttachments,
  uploadAttachments,
  getAttachmentStream,
  deleteAttachment,
  cleanupStorageKeys,
};
