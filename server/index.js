import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { startCleanupScheduler } from './utils/cleanup.js';

const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/flowfile';

async function start() {
  await mongoose.connect(MONGO_URI);
  console.log(`[MongoDB] Connected to ${MONGO_URI}`);

  startCleanupScheduler();

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[FlowFile API] Listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
