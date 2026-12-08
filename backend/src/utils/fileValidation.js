const path = require('node:path');
const AppError = require('./AppError');
const {
  ALLOWED_ATTACHMENT_TYPES,
  ALLOWED_EXCEL_EXTENSIONS,
  ALLOWED_EXCEL_MIME_TYPES,
  ALLOWED_LOGO_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_EXCEL_FILE_SIZE_BYTES,
  MAX_LOGO_SIZE_BYTES,
} = require('./constants');

const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DOC_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

const sanitizeFilename = (rawName) => {
  const base = path.basename(String(rawName || 'attachment'))
    .replace(/[\x00-\x1f\x7f"\\/:*?<>|]/g, '_')
    .trim();
  if (!base || base === '.' || base === '..') {
    return 'attachment';
  }
  if (base.length <= 200) return base;
  const ext = path.extname(base);
  const stem = base.slice(0, 200 - ext.length);
  return `${stem}${ext}`;
};

const extractZipEntryNames = (buffer, archiveLabel = 'DOCX') => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) {
    throw new AppError(`Invalid ${archiveLabel} archive structure.`, 400);
  }

  const minSearchOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;

  for (let i = buffer.length - 22; i >= minSearchOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new AppError(`Invalid ${archiveLabel} archive: missing ZIP central directory.`, 400);
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (cdOffset + cdSize > eocdOffset || totalEntries === 0) {
    throw new AppError(`Invalid ${archiveLabel} archive: corrupted ZIP directory.`, 400);
  }

  const entryNames = [];
  let cursor = cdOffset;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (cursor + 46 > eocdOffset || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new AppError(`Invalid ${archiveLabel} archive: malformed ZIP entry header.`, 400);
    }

    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const headerEnd = cursor + 46 + fileNameLen + extraLen + commentLen;

    if (headerEnd > eocdOffset) {
      throw new AppError(`Invalid ${archiveLabel} archive: truncated entry metadata.`, 400);
    }

    const name = buffer.subarray(cursor + 46, cursor + 46 + fileNameLen).toString('utf8');
    entryNames.push(name);
    cursor = headerEnd;
  }

  return entryNames;
};

const validateMagicBytesAndStructure = (buffer, extension) => {
  switch (extension) {
    case '.pdf': {
      if (buffer.length < 5 || !buffer.subarray(0, 5).equals(PDF_MAGIC)) {
        throw new AppError('Invalid PDF file signature.', 400);
      }
      break;
    }
    case '.png': {
      if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_MAGIC)) {
        throw new AppError('Invalid PNG file signature.', 400);
      }
      break;
    }
    case '.jpg':
    case '.jpeg': {
      if (
        buffer.length < 3 ||
        buffer[0] !== 0xff ||
        buffer[1] !== 0xd8 ||
        buffer[2] !== 0xff
      ) {
        throw new AppError('Invalid JPEG file signature.', 400);
      }
      break;
    }
    case '.doc': {
      if (buffer.length < 8 || !buffer.subarray(0, 8).equals(DOC_MAGIC)) {
        throw new AppError('Invalid DOC file signature.', 400);
      }
      break;
    }
    case '.docx': {
      if (buffer.length < 4 || !buffer.subarray(0, 4).equals(ZIP_MAGIC)) {
        throw new AppError('Invalid DOCX file signature.', 400);
      }
      const entries = extractZipEntryNames(buffer);
      const hasContentTypes = entries.includes('[Content_Types].xml');
      const hasWordDocument = entries.includes('word/document.xml');
      if (!hasContentTypes || !hasWordDocument) {
        throw new AppError(
          'Invalid DOCX archive: required Word document entries are missing.',
          400
        );
      }
      break;
    }
    default:
      throw new AppError('Unsupported file type.', 400);
  }
};

const validateUploadedFile = (file) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new AppError('Invalid uploaded file payload.', 400);
  }

  const cleanOriginalName = sanitizeFilename(file.originalname);
  const extension = path.extname(cleanOriginalName).toLowerCase();
  const allowedMimes = ALLOWED_ATTACHMENT_TYPES[extension];

  if (!allowedMimes) {
    throw new AppError(
      `Unsupported file extension "${extension || 'unknown'}". Allowed types: PDF, JPG, JPEG, PNG, DOC, DOCX.`,
      400
    );
  }

  if (!allowedMimes.includes(file.mimetype)) {
    throw new AppError(
      `MIME type "${file.mimetype}" does not match extension "${extension}".`,
      400
    );
  }

  if (file.size <= 0 || file.buffer.length <= 0) {
    throw new AppError(`File "${cleanOriginalName}" is empty.`, 400);
  }

  if (file.size > MAX_ATTACHMENT_SIZE_BYTES || file.buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new AppError(`File "${cleanOriginalName}" exceeds the 10 MB size limit.`, 400);
  }

  validateMagicBytesAndStructure(file.buffer, extension);

  return {
    originalName: cleanOriginalName,
    extension,
    mimeType: file.mimetype,
    sizeBytes: file.buffer.length,
    buffer: file.buffer,
  };
};

const validateUploadedExcelFile = (file) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new AppError('Please upload an Excel (.xlsx) file.', 400);
  }

  const cleanOriginalName = sanitizeFilename(file.originalname);
  const extension = path.extname(cleanOriginalName).toLowerCase();

  if (!ALLOWED_EXCEL_EXTENSIONS.includes(extension)) {
    throw new AppError(
      `Unsupported file extension "${extension || 'unknown'}". Only .xlsx Excel files are allowed.`,
      400
    );
  }

  if (!ALLOWED_EXCEL_MIME_TYPES.includes(file.mimetype)) {
    throw new AppError(
      `MIME type "${file.mimetype}" is not valid for an .xlsx Excel file.`,
      400
    );
  }

  if (file.size <= 0 || file.buffer.length <= 0) {
    throw new AppError(`File "${cleanOriginalName}" is empty.`, 400);
  }

  if (file.size > MAX_EXCEL_FILE_SIZE_BYTES || file.buffer.length > MAX_EXCEL_FILE_SIZE_BYTES) {
    throw new AppError(`File "${cleanOriginalName}" exceeds the 5 MB Excel upload limit.`, 400);
  }

  if (file.buffer.length < 4 || !file.buffer.subarray(0, 4).equals(ZIP_MAGIC)) {
    throw new AppError('Invalid Excel (.xlsx) file signature.', 400);
  }

  const entries = extractZipEntryNames(file.buffer, 'Excel (.xlsx)');
  const hasContentTypes = entries.includes('[Content_Types].xml');
  const hasWorkbook = entries.includes('xl/workbook.xml');

  if (!hasContentTypes || !hasWorkbook) {
    throw new AppError('Invalid Excel (.xlsx) archive: required workbook entries are missing.', 400);
  }

  return {
    originalName: cleanOriginalName,
    extension,
    mimeType: file.mimetype,
    sizeBytes: file.buffer.length,
    buffer: file.buffer,
  };
};

const validateUploadedLogoFile = (file) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new AppError('Please select a PNG, JPG, or JPEG logo image to upload.', 400);
  }

  const cleanOriginalName = sanitizeFilename(file.originalname);
  const extension = path.extname(cleanOriginalName).toLowerCase();
  const allowedMimes = ALLOWED_LOGO_TYPES[extension];

  if (!allowedMimes) {
    throw new AppError(
      `Unsupported logo extension "${extension || 'unknown'}". Allowed formats: PNG, JPG, JPEG.`,
      400
    );
  }

  if (!allowedMimes.includes(file.mimetype)) {
    throw new AppError(
      `MIME type "${file.mimetype}" does not match logo extension "${extension}".`,
      400
    );
  }

  if (file.size <= 0 || file.buffer.length <= 0) {
    throw new AppError(`Logo file "${cleanOriginalName}" is empty.`, 400);
  }

  if (file.size > MAX_LOGO_SIZE_BYTES || file.buffer.length > MAX_LOGO_SIZE_BYTES) {
    throw new AppError('Logo file size exceeds the 2 MB limit.', 400);
  }

  validateMagicBytesAndStructure(file.buffer, extension);

  return {
    originalName: cleanOriginalName,
    extension,
    mimeType: file.mimetype,
    sizeBytes: file.buffer.length,
    buffer: file.buffer,
  };
};

module.exports = {
  sanitizeFilename,
  extractZipEntryNames,
  validateUploadedFile,
  validateUploadedExcelFile,
  validateUploadedLogoFile,
};
