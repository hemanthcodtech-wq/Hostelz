import multer from 'multer';
import env from '../config/env.js';
import { badRequest } from '../utils/ApiError.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function hasValidMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP';
  }
  if (mimeType === 'application/pdf') {
    return buffer.slice(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

const storage = multer.memoryStorage();

export const uploadSingleFile = multer({
  storage,
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
  },
  fileFilter(req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(badRequest('Unsupported file type. Allowed: JPEG, PNG, WEBP, PDF', 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
}).single('file');

export function validateUploadedFileSignature(req, res, next) {
  if (!req.file) {
    return next(badRequest('File upload is required', 'FILE_REQUIRED'));
  }
  if (!hasValidMagicBytes(req.file.buffer, req.file.mimetype)) {
    return next(badRequest('File contents do not match declared file type', 'INVALID_FILE_SIGNATURE'));
  }
  return next();
}
