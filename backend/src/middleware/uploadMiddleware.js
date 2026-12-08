const path = require('node:path');
const multer = require('multer');
const AppError = require('../utils/AppError');
const {
  ALLOWED_ATTACHMENT_TYPES,
  ALLOWED_EXCEL_EXTENSIONS,
  ALLOWED_EXCEL_MIME_TYPES,
  ALLOWED_LOGO_TYPES,
  MAX_ATTACHMENTS_PER_UPLOAD,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_EXCEL_FILE_SIZE_BYTES,
  MAX_LOGO_SIZE_BYTES,
} = require('../utils/constants');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ATTACHMENT_SIZE_BYTES,
    files: MAX_ATTACHMENTS_PER_UPLOAD,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = ALLOWED_ATTACHMENT_TYPES[ext];
    if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
      return cb(
        new AppError(
          `Unsupported file "${file.originalname}". Allowed types: PDF, JPG, JPEG, PNG, DOC, DOCX.`,
          400
        ),
        false
      );
    }
    cb(null, true);
  },
});

const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_EXCEL_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXCEL_EXTENSIONS.includes(ext) || !ALLOWED_EXCEL_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new AppError(
          `Unsupported file "${file.originalname}". Only valid .xlsx Excel files are allowed.`,
          400
        ),
        false
      );
    }
    cb(null, true);
  },
});

const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_LOGO_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = ALLOWED_LOGO_TYPES[ext];
    if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
      return cb(
        new AppError(
          `Unsupported logo "${file.originalname}". Only PNG, JPG, and JPEG images are allowed.`,
          400
        ),
        false
      );
    }
    cb(null, true);
  },
});

const uploadAttachmentsMiddleware = upload.array('files', MAX_ATTACHMENTS_PER_UPLOAD);
const uploadExcelMiddleware = uploadExcel.single('file');
const uploadLogoMiddleware = uploadLogo.single('logo');

module.exports = {
  uploadAttachmentsMiddleware,
  uploadExcelMiddleware,
  uploadLogoMiddleware,
};
