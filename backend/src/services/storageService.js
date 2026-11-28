import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

export function getUploadRoot() {
  const configured = process.env.UPLOAD_DIR || 'uploads';
  return path.isAbsolute(configured) ? configured : path.resolve(backendRoot, configured);
}

export function ensureUploadFolder(subfolder = '') {
  const target = path.join(getUploadRoot(), subfolder);
  fs.mkdirSync(target, { recursive: true });
  return target;
}

class LocalDiskStorageAdapter {
  getPublicUrl(subfolder, filename) {
    const cleanSub = subfolder.replace(/^\/+|\/+$/g, '');
    return cleanSub ? `/uploads/${cleanSub}/${filename}` : `/uploads/${filename}`;
  }

  async saveUploadedFile(file, subfolder = 'general') {
    const folder = ensureUploadFolder(subfolder);
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const filename = `${Date.now()}-${randomUUID()}${ext}`;
    const fullPath = path.join(folder, filename);
    await fs.promises.writeFile(fullPath, file.buffer);
    return {
      url: this.getPublicUrl(subfolder, filename),
      filename,
      size: file.size,
      mimeType: file.mimetype,
      driver: 'local',
    };
  }

  async deleteByUrl(url) {
    if (!url || !url.startsWith('/uploads/')) return;
    const relative = url.replace(/^\/uploads\//, '');
    const safePath = path.resolve(getUploadRoot(), relative);
    if (!safePath.startsWith(getUploadRoot())) return;
    await fs.promises.unlink(safePath).catch(() => {});
  }
}

export function getStorageAdapter() {
  const driver = (process.env.UPLOAD_STORAGE_DRIVER || 'local').toLowerCase();
  if (driver === 'local') return new LocalDiskStorageAdapter();
  // Future adapters (cloudinary / s3) plug in here behind the same interface
  return new LocalDiskStorageAdapter();
}

export const storageService = getStorageAdapter();
