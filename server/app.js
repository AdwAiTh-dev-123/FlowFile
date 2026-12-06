import express from 'express';
import cors from 'cors';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_URL || true,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'flowfile-api' });
  });

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File exceeds maximum allowed upload size' });
    }
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
