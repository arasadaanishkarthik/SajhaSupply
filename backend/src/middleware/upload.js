import path from 'node:path';
import multer from 'multer';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const ALLOWED_DOC_MIME_TYPES = new Set([
  ...ALLOWED_MIME_TYPES,
  'application/pdf',
]);
const ALLOWED_DOC_EXTENSIONS = new Set([...ALLOWED_EXTENSIONS, '.pdf']);

const maxMb = Number(process.env.MAX_UPLOAD_MB) || 5;

export function hasValidMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === '.gif') {
    return buffer.subarray(0, 4).toString('ascii') === 'GIF8';
  }
  if (ext === '.webp') {
    return buffer.length >= 12
      && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
      && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (ext === '.pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

export function assertValidUploadedBuffer(file) {
  if (!file) return;
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!hasValidMagicBytes(file.buffer, ext)) {
    const err = new Error('Uploaded file content does not match the declared file format.');
    err.status = 400;
    throw err;
  }
}

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      const err = new Error('Only JPEG, PNG, WebP, and GIF image files are allowed.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

export const onboardingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_DOC_MIME_TYPES.has(file.mimetype) || !ALLOWED_DOC_EXTENSIONS.has(ext)) {
      const err = new Error('Only JPEG, PNG, WebP, GIF, or PDF files are allowed.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});
