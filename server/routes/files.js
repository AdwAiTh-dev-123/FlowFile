import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import mime from 'mime-types';
import { nanoid } from 'nanoid';
import File from '../models/File.js';
import Folder from '../models/Folder.js';
import { optionalAuth, requireAuth, signToken } from '../middleware/auth.js';
import { uploadMiddleware, UPLOAD_DIR } from '../middleware/upload.js';
import { deletePhysicalFile } from '../utils/cleanup.js';
import { createGuestAccount } from './auth.js';
import {
  checkFolderAccess,
  resolveExpiration,
  serializeFile,
  serializeFolder,
} from '../utils/access.js';

const router = express.Router();

async function authorizeFileRead(fileId, req) {
  const file = await File.findById(fileId);
  if (!file) return { ok: false, status: 404, error: 'File not found' };

  if (file.expiresAt && file.expiresAt <= new Date()) {
    return { ok: false, status: 410, error: 'This file has expired' };
  }

  const folder = await Folder.findById(file.folderId);
  const access = await checkFolderAccess(folder, req);
  if (!access.ok) return access;

  const diskPath = path.join(UPLOAD_DIR, path.basename(file.storedName));
  if (!fs.existsSync(diskPath)) {
    return { ok: false, status: 404, error: 'File data missing from storage' };
  }

  return { ok: true, file, diskPath };
}

router.post(
  '/upload',
  optionalAuth,
  uploadMiddleware.array('files', 50),
  async (req, res, next) => {
    try {
      const uploadedFiles = req.files || [];
      if (uploadedFiles.length === 0) {
        return res.status(400).json({ error: 'At least one file is required' });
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
          await Promise.all(uploadedFiles.map((f) => deletePhysicalFile(f.filename)));
          return res.status(404).json({ error: 'Target folder not found' });
        }
      } else {
        // Quick drop from Home creates a dedicated public share folder inside root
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

      const fileExpiresAt = resolveExpiration(req.body.expiration) || targetFolder.expiresAt || null;

      const createdFiles = await File.insertMany(
        uploadedFiles.map((f) => ({
          shortId: nanoid(10),
          originalName: f.originalname,
          storedName: f.filename,
          mimeType:
            f.mimetype && f.mimetype !== 'application/octet-stream'
              ? f.mimetype
              : mime.lookup(f.originalname) || 'application/octet-stream',
          size: f.size,
          folderId: targetFolder._id,
          ownerId: activeUser._id,
          expiresAt: fileExpiresAt,
        }))
      );

      res.status(201).json({
        folder: serializeFolder(targetFolder),
        files: createdFiles.map(serializeFile),
        guestSession,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id/preview', optionalAuth, async (req, res, next) => {
  try {
    const auth = await authorizeFileRead(req.params.id, req);
    if (!auth.ok) return res.status(auth.status).json(auth);

    const { file, diskPath } = auth;
    const stat = fs.statSync(diskPath);
    const total = stat.size;
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
    );

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      if (Number.isNaN(start) || start >= total || end >= total) {
        return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', end - start + 1);
      fs.createReadStream(diskPath, { start, end }).pipe(res);
    } else {
      res.setHeader('Content-Length', total);
      fs.createReadStream(diskPath).pipe(res);
    }
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', optionalAuth, async (req, res, next) => {
  try {
    const auth = await authorizeFileRead(req.params.id, req);
    if (!auth.ok) return res.status(auth.status).json(auth);

    const { file, diskPath } = auth;
    await File.updateOne({ _id: file._id }, { $inc: { downloads: 1 } });

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
    );
    res.setHeader('Content-Length', file.size);
    fs.createReadStream(diskPath).pipe(res);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ownerId: req.user._id });
    if (!file) return res.status(404).json({ error: 'File not found' });

    const { name, targetFolderShortId } = req.body;
    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ error: 'File name cannot be empty' });
      file.originalName = name.trim();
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
