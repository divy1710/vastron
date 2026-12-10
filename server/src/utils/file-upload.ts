import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { ApiError } from './ApiError';

// Lazy directory resolution — never mkdirSync at import time (Vercel serverless FS is read-only)
const getUploadsDir = (): string => {
  const base = process.env.VERCEL ? '/tmp' : process.cwd();
  const dir = path.join(base, 'uploads', 'employees');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

// Allowed MIME types
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

/**
 * Validates magic bytes of an image buffer to verify true content type.
 */
export function validateImageMagicBytes(buffer: Buffer): { isValid: boolean; detectedType?: string } {
  if (!buffer || buffer.length < 4) {
    return { isValid: false };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { isValid: true, detectedType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { isValid: true, detectedType: 'image/png' };
  }

  // WebP: RIFF .... WEBP
  // Bytes 0-3: 'RIFF' (0x52 0x49 0x46 0x46), Bytes 8-11: 'WEBP' (0x57 0x45 0x42 0x50)
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { isValid: true, detectedType: 'image/webp' };
  }

  return { isValid: false };
}

// Memory storage so we can validate magic bytes BEFORE writing to disk
const memoryStorage = multer.memoryStorage();

export const uploadEmployeePhotoMiddleware = multer({
  storage: memoryStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext) || !ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new ApiError(400, 'Invalid file type. Only JPEG, PNG, and WebP images are allowed.'));
    }
    cb(null, true);
  },
}).single('photo');

/**
 * Saves a validated image buffer to disk and returns the public path.
 */
export function saveValidatedImageToDisk(buffer: Buffer, originalExt: string): string {
  const ext = originalExt.startsWith('.') ? originalExt.toLowerCase() : `.${originalExt.toLowerCase()}`;
  const filename = `emp-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const filePath = path.join(getUploadsDir(), filename);

  fs.writeFileSync(filePath, buffer);
  return `/uploads/employees/${filename}`;
}
