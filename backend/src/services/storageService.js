const fs = require('node:fs');
const path = require('node:path');
const AppError = require('../utils/AppError');

const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

const resolveSafePath = (storageKey) => {
  if (!storageKey || typeof storageKey !== 'string') {
    throw new AppError('Invalid file storage key.', 400);
  }

  const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
  const resolved = path.resolve(UPLOAD_ROOT, normalizedKey);
  const rootPrefix = UPLOAD_ROOT.endsWith(path.sep) ? UPLOAD_ROOT : `${UPLOAD_ROOT}${path.sep}`;

  if (!resolved.startsWith(rootPrefix)) {
    throw new AppError('Access outside storage root is forbidden.', 403);
  }

  return resolved;
};

const saveFile = async ({ buffer, storageKey }) => {
  const targetPath = resolveSafePath(storageKey);
  await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.promises.writeFile(targetPath, buffer);
  return targetPath;
};

const fileExists = async (storageKey) => {
  try {
    const targetPath = resolveSafePath(storageKey);
    await fs.promises.access(targetPath, fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
};

const createReadStream = (storageKey) => {
  const targetPath = resolveSafePath(storageKey);
  return fs.createReadStream(targetPath);
};

const deleteFile = async (storageKey) => {
  try {
    const targetPath = resolveSafePath(storageKey);
    await fs.promises.unlink(targetPath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    console.error(`Failed to delete stored file (${storageKey}):`, error.message);
    return false;
  }
};

module.exports = {
  UPLOAD_ROOT,
  resolveSafePath,
  saveFile,
  fileExists,
  createReadStream,
  deleteFile,
};
