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
