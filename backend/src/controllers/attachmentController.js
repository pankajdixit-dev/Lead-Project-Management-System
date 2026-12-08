const attachmentService = require('../services/attachmentService');

const buildSafeContentDisposition = (dispositionType, filename) => {
  const asciiFallback = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(filename);
  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
};

const getLeadAttachments = async (req, res, next) => {
  try {
    const attachments = await attachmentService.listAttachments('LEAD', req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: { attachments },
    });
  } catch (error) {
    next(error);
  }
};

const uploadLeadAttachments = async (req, res, next) => {
  try {
    const attachments = await attachmentService.uploadAttachments(
      'LEAD',
      req.params.id,
      req.user,
      req.files
    );
    res.status(201).json({
      success: true,
      message: `${attachments.length} file(s) uploaded successfully.`,
      data: { attachments },
    });
  } catch (error) {
    next(error);
  }
};

const getProjectAttachments = async (req, res, next) => {
  try {
    const attachments = await attachmentService.listAttachments('PROJECT', req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: { attachments },
    });
  } catch (error) {
    next(error);
  }
};

const uploadProjectAttachments = async (req, res, next) => {
  try {
    const attachments = await attachmentService.uploadAttachments(
      'PROJECT',
      req.params.id,
      req.user,
      req.files
    );
    res.status(201).json({
      success: true,
      message: `${attachments.length} file(s) uploaded successfully.`,
      data: { attachments },
    });
  } catch (error) {
    next(error);
  }
};

const streamAttachment = async (req, res, next, { inline }) => {
  try {
    const { attachment, stream } = await attachmentService.getAttachmentStream(
      req.params.attachmentId,
      { inline, user: req.user }
    );

    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      buildSafeContentDisposition(inline ? 'inline' : 'attachment', attachment.originalName)
    );

    stream.on('error', (err) => {
      if (!res.headersSent) {
        next(err);
      } else {
        res.destroy(err);
      }
    });

    stream.pipe(res);
  } catch (error) {
    next(error);
  }
};

const previewAttachment = (req, res, next) => streamAttachment(req, res, next, { inline: true });

const downloadAttachment = (req, res, next) => streamAttachment(req, res, next, { inline: false });

const deleteAttachment = async (req, res, next) => {
  try {
    await attachmentService.deleteAttachment(req.params.attachmentId, req.user);
    res.status(200).json({
      success: true,
      message: 'Attachment deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLeadAttachments,
  uploadLeadAttachments,
  getProjectAttachments,
  uploadProjectAttachments,
  previewAttachment,
  downloadAttachment,
  deleteAttachment,
};
