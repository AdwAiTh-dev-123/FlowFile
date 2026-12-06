import express from 'express';
import bcrypt from 'bcryptjs';
import archiver from 'archiver';
import mongoose from 'mongoose';
import { nanoid } from 'nanoid';
import Folder from '../models/Folder.js';
import File from '../models/File.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { deleteFolderRecursive } from '../utils/cleanup.js';
import { getStoredFileStream } from '../utils/storage.js';
import {
  checkFolderAccess,
  resolveExpiration,
  serializeFile,
  serializeFolder,
} from '../utils/access.js';

const router = express.Router();

async function buildBreadcrumbs(folder, isOwner) {
  const crumbs = [];
  let current = folder;
  let guard = 0;

  while (current && guard < 20) {
    crumbs.unshift({
      id: current._id.toString(),
      shortId: current.shortId,
      name: current.name,
      isRoot: current.isRoot,
    });
    if (!current.parentId || !isOwner) break;
    current = await Folder.findById(current.parentId);
    guard += 1;
  }
  return crumbs;
}

router.get('/:shortId', optionalAuth, async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ shortId: req.params.shortId });
    const access = await checkFolderAccess(folder, req);
    if (!access.ok) {
      return res.status(access.status).json(access);
    }

    const now = new Date();
    const activeFilter = { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] };

    const [subfolders, files, breadcrumbs] = await Promise.all([
      Folder.find({ parentId: folder._id, ...activeFilter }).sort({ name: 1 }),
      File.find({ folderId: folder._id, ...activeFilter }).sort({ createdAt: -1 }),
      buildBreadcrumbs(folder, access.isOwner),
    ]);

    res.json({
      folder: serializeFolder(folder),
      isOwner: access.isOwner,
      breadcrumbs,
      subfolders: subfolders.map(serializeFolder),
      files: files.map(serializeFile),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:shortId/unlock', async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ shortId: req.params.shortId });
    if (!folder) return res.status(404).json({ error: 'Folder not found' });
    if (folder.expiresAt && folder.expiresAt <= new Date()) {
      return res.status(410).json({ error: 'This share link has expired' });
    }
    if (!folder.passwordHash) {
      return res.json({ unlocked: true });
    }

    const valid = await bcrypt.compare(String(req.body.password || ''), folder.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password' });
    }
    res.json({ unlocked: true });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { name, parentShortId, isPublic = true, password, expiration } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Folder name is required' });
    }

    let parentFolder = null;
    if (parentShortId) {
      parentFolder = await Folder.findOne({ shortId: parentShortId, ownerId: req.user._id });
      if (!parentFolder) {
        return res.status(404).json({ error: 'Parent folder not found' });
      }
    } else {
      parentFolder = await Folder.findById(req.user.rootFolderId);
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    const folder = await Folder.create({
      shortId: nanoid(8),
      name: name.trim(),
      ownerId: req.user._id,
      parentId: parentFolder ? parentFolder._id : null,
      isRoot: false,
      isPublic: Boolean(isPublic),
      passwordHash,
      expiresAt: resolveExpiration(expiration),
    });

    res.status(201).json({ folder: serializeFolder(folder) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Folder not found' });
    }
    const folder = await Folder.findOne({ _id: req.params.id, ownerId: req.user._id });
    if (!folder) {
      return res.status(404).json({ error: 'Folder not found' });
    }

    const { name, isPublic, password, removePassword, expiration, parentShortId } = req.body;

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ error: 'Folder name cannot be empty' });
      folder.name = name.trim();
    }

    if (isPublic !== undefined) {
      folder.isPublic = Boolean(isPublic);
    }

    if (removePassword) {
      folder.passwordHash = null;
    } else if (password) {
      folder.passwordHash = await bcrypt.hash(password, 10);
    }

    if (expiration !== undefined && !folder.isRoot) {
      folder.expiresAt = resolveExpiration(expiration);
    }

    if (parentShortId !== undefined && !folder.isRoot) {
      const targetParent = await Folder.findOne({ shortId: parentShortId, ownerId: req.user._id });
      if (!targetParent) return res.status(404).json({ error: 'Target parent folder not found' });
      if (targetParent._id.toString() === folder._id.toString()) {
        return res.status(400).json({ error: 'Cannot move folder into itself' });
      }
      folder.parentId = targetParent._id;
    }

    await folder.save();
    res.json({ folder: serializeFolder(folder) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Folder not found' });
    }
    const folder = await Folder.findOne({ _id: req.params.id, ownerId: req.user._id });
    if (!folder) {
      return res.status(404).json({ error: 'Folder not found' });
    }
    if (folder.isRoot) {
      return res.status(400).json({ error: 'Cannot delete root folder' });
    }

    await deleteFolderRecursive(folder._id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/:shortId/download', optionalAuth, async (req, res, next) => {
  try {
    const folder = await Folder.findOne({ shortId: req.params.shortId });
    const access = await checkFolderAccess(folder, req);
    if (!access.ok) {
      return res.status(access.status).json(access);
    }

    const now = new Date();
    const files = await File.find({
      folderId: folder._id,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    });

    if (files.length === 0) {
      return res.status(400).json({ error: 'No files in this folder to download' });
    }

    const safeZipName = `${folder.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'flowfile-bundle'}.zip`;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeZipName}"`);

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.on('error', (err) => next(err));
    archive.pipe(res);

    const usedNames = new Map();
    for (const file of files) {
      const stream = await getStoredFileStream(file.storedName);
      if (!stream) continue;

      const count = usedNames.get(file.originalName) || 0;
      usedNames.set(file.originalName, count + 1);
      const entryName = count === 0 ? file.originalName : `(${count}) ${file.originalName}`;

      archive.append(stream, { name: entryName });
    }

    await File.updateMany({ _id: { $in: files.map((f) => f._id) } }, { $inc: { downloads: 1 } });
    await archive.finalize();
  } catch (err) {
    next(err);
  }
});

export default router;
