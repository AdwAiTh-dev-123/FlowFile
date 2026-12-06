import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { BLOCKED_EXTENSIONS, BLOCKED_MIME_TYPES } from '../utils/scanner.js';

export const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'flowfile-uploads');

export function getUploadLimits() {
  return {
    maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB || 100),
    maxFilesPerUpload: Number(process.env.MAX_FILES_PER_UPLOAD || 20),
  };
}

export function ensureTempUploadDir() {
  if (!fs.existsSync(TEMP_UPLOAD_DIR)) {
    fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
  }
}

ensureTempUploadDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureTempUploadDir();
    cb(null, TEMP_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').slice(0, 20);
    cb(null, `${nanoid(16)}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase().split(';')[0].trim();

  if (BLOCKED_EXTENSIONS.has(ext) || BLOCKED_MIME_TYPES.has(mime)) {
    const err = new Error(`Upload rejected: "${file.originalname}" is a blocked executable or unsafe file type`);
    err.status = 422;
    return cb(err, false);
  }

  cb(null, true);
}

export function createUploadMiddleware() {
  const { maxFileSizeMb, maxFilesPerUpload } = getUploadLimits();
  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: Math.floor(maxFileSizeMb * 1024 * 1024),
      files: maxFilesPerUpload,
    },
  });
}

export const uploadMiddleware = createUploadMiddleware();
