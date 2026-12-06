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
 * Checks whether a request is authorized to read/download a folder or its contents.
 * Owners always bypass password and private visibility checks.
 */
export async function checkFolderAccess(folder, req) {
  if (!folder) {
    return { ok: false, status: 404, error: 'Folder not found' };
  }

  if (folder.expiresAt && folder.expiresAt <= new Date()) {
    return { ok: false, status: 410, error: 'This share link has expired' };
  }

  const isOwner = Boolean(req.user && folder.ownerId.toString() === req.user._id.toString());

  if (!folder.isPublic && !isOwner) {
    return { ok: false, status: 403, error: 'This folder is private' };
  }

  if (folder.passwordHash && !isOwner) {
    const supplied = req.headers['x-folder-password'] || req.query?.password || '';
    if (!supplied) {
      return {
        ok: false,
        status: 401,
        error: 'Password required to access this folder',
        passwordRequired: true,
        folderName: folder.name,
        shortId: folder.shortId,
      };
    }

    const matches = await bcrypt.compare(String(supplied), folder.passwordHash);
    if (!matches) {
      return {
        ok: false,
        status: 401,
        error: 'Incorrect password',
        passwordRequired: true,
        folderName: folder.name,
        shortId: folder.shortId,
      };
    }
  }

  return { ok: true, isOwner };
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
    expiresAt: file.expiresAt,
    createdAt: file.createdAt,
  };
}
