import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import folderRoutes from './routes/folders.js';
import fileRoutes from './routes/files.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { getUploadLimits } from './middleware/upload.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: process.env.CLIENT_URL || true,
      credentials: true,
    })
  );
  app.use(express.json());

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'flowfile-api', limits: getUploadLimits() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/folders', folderRoutes);
  app.use('/api/files', fileRoutes);

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      const { maxFileSizeMb } = getUploadLimits();
      return res
        .status(413)
        .json({ error: `File exceeds the ${maxFileSizeMb} MB per-file upload limit` });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      const { maxFilesPerUpload } = getUploadLimits();
      return res
        .status(413)
        .json({ error: `Too many files in one upload (max ${maxFilesPerUpload})` });
    }
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
