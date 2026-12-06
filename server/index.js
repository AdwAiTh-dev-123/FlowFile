import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { getJwtSecret } from './middleware/auth.js';
import { startCleanupScheduler } from './utils/cleanup.js';
import { isSupabaseConfigured, validateStorageConfig } from './utils/storage.js';

const PORT = Number(process.env.PORT || 5000);

function resolveMongoUri() {
  if (process.env.MONGO_URI) return process.env.MONGO_URI;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('MONGO_URI environment variable must be set in production');
  }
  return 'mongodb://127.0.0.1:27017/flowfile';
}

async function start() {
  getJwtSecret();
  validateStorageConfig();
  const mongoUri = resolveMongoUri();

  await mongoose.connect(mongoUri);
  console.log('[MongoDB] Connected');
  console.log(`[Storage] Driver: ${isSupabaseConfigured() ? 'supabase' : 'local'}`);

  startCleanupScheduler();

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[FlowFile API] Listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('[Startup Error]', err.message);
  process.exit(1);
});
