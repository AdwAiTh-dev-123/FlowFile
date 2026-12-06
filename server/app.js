import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import folderRoutes from './routes/folders.js';
import fileRoutes from './routes/files.js';
import supportRoutes from './routes/support.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { getUploadLimits } from './middleware/upload.js';

function parseAllowedOrigins() {
  return (process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function buildCorsOriginOption() {
  const allowedOrigins = parseAllowedOrigins();
  if (allowedOrigins.length === 0) {
    return process.env.NODE_ENV === 'production' ? false : true;
  }
  return (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  };
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (!req.path.endsWith('/preview')) {
      res.setHeader('X-Frame-Options', 'DENY');
    }
    next();
  });

  app.use(
    cors({
      origin: buildCorsOriginOption(),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'flowfile-api', limits: getUploadLimits() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/folders', folderRoutes);
  app.use('/api/files', fileRoutes);
  app.use('/api/support', supportRoutes);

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
    const status = err.status || 500;
    const isProd = process.env.NODE_ENV === 'production';
    const message = status >= 500 && isProd ? 'Internal server error' : err.message || 'Internal server error';
    res.status(status).json({ error: message });
  });

  return app;
}
