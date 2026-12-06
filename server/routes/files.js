import path from 'node:path';
import express from 'express';
import bcrypt from 'bcryptjs';
import mime from 'mime-types';
import mongoose from 'mongoose';
import { nanoid } from 'nanoid';
import File from '../models/File.js';
import Folder from '../models/Folder.js';
import { optionalAuth, requireAuth, signToken } from '../middleware/auth.js';
import { createUploadMiddleware, getUploadLimits, TEMP_UPLOAD_DIR } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { deletePhysicalFile } from '../utils/cleanup.js';
import { scanUploadedFile } from '../utils/scanner.js';
import {
  deleteStoredFile,
  removeTempFile,
  saveUploadedFile,
  sendStoredFileDownload,
  sendStoredFilePreview,
} from '../utils/storage.js';
import { createGuestAccount } from './auth.js';
import {
  checkFileAccess,
  resolveExpiration,
  serializeFile,
  serializeFolder,
} from '../utils/access.js';

const router = express.Router();

function resolveUploadMime(file) {
  if (file.mimetype && file.mimetype !== 'application/octet-stream') {
    return file.mimetype;
  }
  return mime.lookup(file.originalname) || 'application/octet-stream';
}

function getTempUploadPath(file) {
  return file.path || path.join(TEMP_UPLOAD_DIR, path.basename(file.filename));
}

async function cleanupTempUploads(files) {
  await Promise.all(files.map((item) => removeTempFile(getTempUploadPath(item))));
}

async function authorizeFileRead(fileQuery, req) {
  if (typeof fileQuery === 'string' && !mongoose.isValidObjectId(fileQuery)) {
    return { ok: false, status: 404, error: 'File not found' };
  }

  const file =
    typeof fileQuery === 'string'
      ? await File.findById(fileQuery)
      : await File.findOne(fileQuery);
  if (!file) return { ok: false, status: 404, error: 'File not found' };

  const folder = await Folder.findById(file.folderId);
  const access = await checkFileAccess(file, folder, req);
  if (!access.ok) return access;

  return { ok: true, file, isOwner: access.isOwner };
}

function handleUploadMiddleware(req, res, next) {
  const { maxFilesPerUpload } = getUploadLimits();
  createUploadMiddleware().array('files', maxFilesPerUpload)(req, res, next);
}

router.post(
  '/upload',
  uploadLimiter,
  optionalAuth,
  handleUploadMiddleware,
  async (req, res, next) => {
    const uploadedFiles = req.files || [];
    const persistedNames = [];
    try {
      if (uploadedFiles.length === 0) {
        return res.status(400).json({ error: 'At least one file is required' });
      }

      // Scan every uploaded file for dangerous extensions, spoofed binary magic bytes, and malware signatures
      for (const f of uploadedFiles) {
        const scan = await scanUploadedFile({
          diskPath: getTempUploadPath(f),
          originalName: f.originalname,
          mimeType: f.mimetype,
        });
        if (!scan.safe) {
          await cleanupTempUploads(uploadedFiles);
          return res.status(422).json({ error: `Upload rejected: ${scan.reason}` });
        }
      }

      let activeUser = req.user;
      let guestSession = null;

      if (!activeUser) {
        const created = await createGuestAccount();
        activeUser = created.user;
        guestSession = {
          token: signToken(activeUser),
          user: {
            id: activeUser._id.toString(),
            username: activeUser.username,
            email: null,
            isGuest: true,
            avatarSeed: activeUser.avatarSeed,
            rootFolderId: created.rootFolder._id.toString(),
            rootFolderShortId: created.rootFolder.shortId,
          },
        };
      }

      let targetFolder = null;
      const requestedShortId = req.body.folderShortId;

      if (requestedShortId) {
        targetFolder = await Folder.findOne({
          shortId: requestedShortId,
          ownerId: activeUser._id,
        });
        if (!targetFolder) {
          await cleanupTempUploads(uploadedFiles);
          return res.status(404).json({ error: 'Target folder not found' });
        }
      } else {
        const label = new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        targetFolder = await Folder.create({
          shortId: nanoid(8),
          name: `Upload · ${label}`,
          ownerId: activeUser._id,
          parentId: activeUser.rootFolderId,
          isRoot: false,
          isPublic: true,
          expiresAt: resolveExpiration(req.body.expiration),
        });
      }

      for (const f of uploadedFiles) {
        await saveUploadedFile(getTempUploadPath(f), f.filename, resolveUploadMime(f));
        persistedNames.push(f.filename);
      }

      const fileExpiresAt = resolveExpiration(req.body.expiration) || targetFolder.expiresAt || null;

      const createdFiles = await File.insertMany(
        uploadedFiles.map((f) => ({
          shortId: nanoid(10),
          originalName: f.originalname,
          storedName: f.filename,
          mimeType: resolveUploadMime(f),
          size: f.size,
          folderId: targetFolder._id,
          ownerId: activeUser._id,
          isPublic: Boolean(targetFolder.isPublic),
          expiresAt: fileExpiresAt,
        }))
      );

      res.status(201).json({
        folder: serializeFolder(targetFolder),
        files: createdFiles.map(serializeFile),
        guestSession,
      });
    } catch (err) {
      await cleanupTempUploads(uploadedFiles);
      await Promise.all(persistedNames.map((name) => deleteStoredFile(name)));
      next(err);
    }
  }
);

router.get('/share/:shortId', optionalAuth, async (req, res, next) => {
  try {
    const file = await File.findOne({ shortId: req.params.shortId });
    if (!file) return res.status(404).json({ error: 'File not found' });

    const folder = await Folder.findById(file.folderId);
    const access = await checkFileAccess(file, folder, req);
    if (!access.ok) {
      return res.status(access.status).json(access);
    }

    res.json({
      file: serializeFile(file),
      isOwner: access.isOwner,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/preview', optionalAuth, async (req, res, next) => {
  try {
    const auth = await authorizeFileRead(req.params.id, req);
    if (!auth.ok) return res.status(auth.status).json(auth);

    await sendStoredFilePreview(req, res, auth.file);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', optionalAuth, async (req, res, next) => {
  try {
    const auth = await authorizeFileRead(req.params.id, req);
    if (!auth.ok) return res.status(auth.status).json(auth);

    await sendStoredFileDownload(res, auth.file);
    if (res.statusCode < 400) {
      await File.updateOne({ _id: auth.file._id }, { $inc: { downloads: 1 } });
    }
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'File not found' });
    }
    const file = await File.findOne({ _id: req.params.id, ownerId: req.user._id });
    if (!file) return res.status(404).json({ error: 'File not found' });

    const {
      name,
      targetFolderShortId,
      isPublic,
      password,
      removePassword,
      expiration,
    } = req.body;

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ error: 'File name cannot be empty' });
      file.originalName = name.trim();
    }

    if (isPublic !== undefined) {
      file.isPublic = Boolean(isPublic);
    }

    if (removePassword) {
      file.passwordHash = null;
    } else if (password) {
      file.passwordHash = await bcrypt.hash(password, 10);
    }

    if (expiration !== undefined) {
      file.expiresAt = resolveExpiration(expiration);
    }

    if (targetFolderShortId !== undefined) {
      const targetFolder = await Folder.findOne({
        shortId: targetFolderShortId,
        ownerId: req.user._id,
      });
      if (!targetFolder) return res.status(404).json({ error: 'Target folder not found' });
      file.folderId = targetFolder._id;
    }

    await file.save();
    res.json({ file: serializeFile(file) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'File not found' });
    }
    const file = await File.findOne({ _id: req.params.id, ownerId: req.user._id });
    if (!file) return res.status(404).json({ error: 'File not found' });

    await deletePhysicalFile(file.storedName);
    await File.deleteOne({ _id: file._id });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
