import path from 'node:path';
import multer from 'multer';
import { BadRequestError } from '../utils/errors.js';

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_DOCUMENT_TYPES: Record<string, readonly string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

export function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  return false;
}

export function getSafeExtension(originalName: string, mimeType: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const allowedExts = ALLOWED_DOCUMENT_TYPES[mimeType];
  if (!allowedExts || !allowedExts.includes(ext)) {
    throw new BadRequestError(
      'Invalid document file type. Only PDF, JPG, and PNG files are allowed.',
      'INVALID_FILE_TYPE',
    );
  }
  return ext;
}

export const documentUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOCUMENT_SIZE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    const allowedExts = ALLOWED_DOCUMENT_TYPES[file.mimetype];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExts || !allowedExts.includes(ext)) {
      callback(
        new BadRequestError(
          'Unsupported file format. Permitted types: PDF, JPEG, PNG (max 5 MB).',
          'INVALID_FILE_TYPE',
        ),
      );
      return;
    }
    callback(null, true);
  },
});
