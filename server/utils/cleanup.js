import fs from 'node:fs/promises';
import path from 'node:path';
import cron from 'node-cron';
import File from '../models/File.js';
import Folder from '../models/Folder.js';
import { UPLOAD_DIR } from '../middleware/upload.js';

export async function deletePhysicalFile(storedName) {
  if (!storedName) return;
  const fullPath = path.join(UPLOAD_DIR, path.basename(storedName));
  try {
    await fs.unlink(fullPath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`Failed to delete file ${fullPath}:`, err.message);
    }
  }
}

/**
 * Recursively deletes a folder, all descendant folders, and all contained files on disk + DB.
 */
export async function deleteFolderRecursive(folderId) {
  const subfolders = await Folder.find({ parentId: folderId }).select('_id');
  for (const sub of subfolders) {
    await deleteFolderRecursive(sub._id);
  }

  const files = await File.find({ folderId }).select('storedName');
  await Promise.all(files.map((f) => deletePhysicalFile(f.storedName)));
  await File.deleteMany({ folderId });
  await Folder.deleteOne({ _id: folderId });
}

/**
 * Removes expired files and folders whose expiresAt timestamp is in the past.
 */
export async function purgeExpiredItems() {
  const now = new Date();

  const expiredFiles = await File.find({ expiresAt: { $ne: null, $lte: now } }).select('_id storedName');
  if (expiredFiles.length > 0) {
    await Promise.all(expiredFiles.map((f) => deletePhysicalFile(f.storedName)));
    await File.deleteMany({ _id: { $in: expiredFiles.map((f) => f._id) } });
  }

  const expiredFolders = await Folder.find({ expiresAt: { $ne: null, $lte: now }, isRoot: false }).select('_id');
  for (const folder of expiredFolders) {
    await deleteFolderRecursive(folder._id);
  }

  return {
    purgedFiles: expiredFiles.length,
    purgedFolders: expiredFolders.length,
  };
}

export function startCleanupScheduler() {
  // Run every 15 minutes
  return cron.schedule('*/15 * * * *', async () => {
    try {
      const result = await purgeExpiredItems();
      if (result.purgedFiles > 0 || result.purgedFolders > 0) {
        console.log('[Cleanup] Purged expired items:', result);
      }
    } catch (err) {
      console.error('[Cleanup] Error purging expired items:', err.message);
    }
  });
}
