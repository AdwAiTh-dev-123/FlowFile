import bcrypt from 'bcryptjs';

const EXPIRATION_MAP = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

export function resolveExpiration(value) {
  if (!value || value === 'never') return null;
  if (EXPIRATION_MAP[value]) {
    return new Date(Date.now() + EXPIRATION_MAP[value]);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Shared authorization check for both Folder and File resources.
 * Owners always bypass password and private visibility checks.
 */
async function verifyAccess(resource, req, label) {
  if (!resource) {
    return { ok: false, status: 404, error: `${label} not found` };
  }

  if (resource.expiresAt && resource.expiresAt <= new Date()) {
    return { ok: false, status: 410, error: 'This share link has expired' };
  }

  const isOwner = Boolean(req.user && resource.ownerId.toString() === req.user._id.toString());

  if (!resource.isPublic && !isOwner) {
    return { ok: false, status: 403, error: `This ${label.toLowerCase()} is private` };
  }

  if (resource.passwordHash && !isOwner) {
    const supplied = req.headers['x-folder-password'] || req.query?.password || '';
    if (!supplied) {
      return {
        ok: false,
        status: 401,
        error: `Password required to access this ${label.toLowerCase()}`,
        passwordRequired: true,
        folderName: resource.name || resource.originalName,
        shortId: resource.shortId,
      };
    }

    const matches = await bcrypt.compare(String(supplied), resource.passwordHash);
    if (!matches) {
      return {
        ok: false,
        status: 401,
        error: 'Incorrect password',
        passwordRequired: true,
        folderName: resource.name || resource.originalName,
        shortId: resource.shortId,
      };
    }
  }

  return { ok: true, isOwner };
}

export function checkFolderAccess(folder, req) {
  return verifyAccess(folder, req, 'Folder');
}

/**
 * A file is accessible if the file itself is shared publicly (checking its own password/expiry),
 * OR if accessed through an accessible parent folder.
 */
export async function checkFileAccess(file, folder, req) {
  if (!file) return { ok: false, status: 404, error: 'File not found' };
  if (file.expiresAt && file.expiresAt <= new Date()) {
    return { ok: false, status: 410, error: 'This file has expired' };
  }

  if (file.isPublic) {
    return verifyAccess(file, req, 'File');
  }

  return verifyAccess(folder, req, 'Folder');
}

export function serializeFolder(folder) {
  return {
    id: folder._id.toString(),
    shortId: folder.shortId,
    name: folder.name,
    parentId: folder.parentId ? folder.parentId.toString() : null,
    isRoot: folder.isRoot,
    isPublic: folder.isPublic,
    hasPassword: Boolean(folder.passwordHash),
    expiresAt: folder.expiresAt,
    createdAt: folder.createdAt,
    updatedAt: folder.updatedAt,
  };
}

export function serializeFile(file) {
  return {
    id: file._id.toString(),
    shortId: file.shortId,
    name: file.originalName,
    mimeType: file.mimeType,
    size: file.size,
    folderId: file.folderId.toString(),
    downloads: file.downloads,
    isPublic: Boolean(file.isPublic),
    hasPassword: Boolean(file.passwordHash),
    expiresAt: file.expiresAt,
    createdAt: file.createdAt,
  };
}
