import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_STORAGE_DIR = path.resolve(__dirname, '../uploads');

const SANDBOXED_PREVIEW_TYPES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
]);

let cachedSupabase = null;
let cachedKey = '';
let testSupabaseClient = null;

/**
 * Allows tests to inject a mock Supabase client without touching real network storage.
 */
export function setSupabaseClientForTest(client) {
  testSupabaseClient = client;
}

function getSupabaseKey() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}

export function isSupabaseConfigured() {
  if (testSupabaseClient) return true;
  if (process.env.STORAGE_DRIVER === 'local') return false;
  return Boolean(process.env.SUPABASE_URL && getSupabaseKey());
}

export function validateStorageConfig() {
  const driver = process.env.STORAGE_DRIVER;
  const isProd = process.env.NODE_ENV === 'production';

  if (driver === 'supabase' && (!process.env.SUPABASE_URL || !getSupabaseKey())) {
    throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required when STORAGE_DRIVER=supabase');
  }

  if (isProd && !isSupabaseConfigured() && process.env.ALLOW_LOCAL_STORAGE !== 'true') {
    throw new Error(
      'Supabase Storage (SUPABASE_URL, SUPABASE_SECRET_KEY) is required in production unless ALLOW_LOCAL_STORAGE=true'
    );
  }
}

function getBucketName() {
  return process.env.SUPABASE_BUCKET || 'flowfile-uploads';
}

function getSupabase() {
  if (testSupabaseClient) return testSupabaseClient;

  const url = process.env.SUPABASE_URL;
  const key = getSupabaseKey();
  if (!url || !key) {
    throw new Error('Supabase credentials (SUPABASE_URL, SUPABASE_SECRET_KEY) are not configured');
  }

  const cacheKey = `${url}|${key}`;
  if (!cachedSupabase || cachedKey !== cacheKey) {
    cachedSupabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedKey = cacheKey;
  }
  return cachedSupabase;
}

function ensureLocalStorageDir() {
  if (!fs.existsSync(LOCAL_STORAGE_DIR)) {
    fs.mkdirSync(LOCAL_STORAGE_DIR, { recursive: true });
  }
}

function resolveLocalPath(storedName) {
  return path.join(LOCAL_STORAGE_DIR, path.basename(storedName));
}

export async function removeTempFile(tempPath) {
  if (!tempPath) return;
  try {
    await fsp.unlink(tempPath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`Failed to remove temp file ${tempPath}:`, err.message);
    }
  }
}

/**
 * Persists a scanned temporary upload to Supabase Storage (or local disk in dev/test)
 * and always removes the temporary staging file.
 */
export async function saveUploadedFile(tempPath, storedName, mimeType) {
  const safeName = path.basename(storedName);
  try {
    if (isSupabaseConfigured()) {
      const stream = fs.createReadStream(tempPath);
      const { error } = await getSupabase()
        .storage.from(getBucketName())
        .upload(safeName, stream, {
          contentType: mimeType || 'application/octet-stream',
          duplex: 'half',
          upsert: false,
        });
      if (error) {
        throw new Error(`Supabase upload failed: ${error.message}`);
      }
      return;
    }

    ensureLocalStorageDir();
    await fsp.copyFile(tempPath, resolveLocalPath(safeName));
  } finally {
    await removeTempFile(tempPath);
  }
}

export async function deleteStoredFile(storedName) {
  if (!storedName) return;
  const safeName = path.basename(storedName);

  if (isSupabaseConfigured()) {
    const { error } = await getSupabase().storage.from(getBucketName()).remove([safeName]);
    if (error) {
      console.error(`Failed to delete ${safeName} from Supabase:`, error.message);
    }
    return;
  }

  try {
    await fsp.unlink(resolveLocalPath(safeName));
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`Failed to delete file ${safeName}:`, err.message);
    }
  }
}

export async function getStoredFileStream(storedName) {
  const safeName = path.basename(storedName);

  if (isSupabaseConfigured()) {
    const { data, error } = await getSupabase().storage.from(getBucketName()).download(safeName);
    if (error || !data) return null;
    if (typeof data.stream === 'function') {
      return Readable.fromWeb(data.stream());
    }
    const buf = Buffer.from(await data.arrayBuffer());
    return Readable.from(buf);
  }

  const diskPath = resolveLocalPath(safeName);
  if (!fs.existsSync(diskPath)) return null;
  return fs.createReadStream(diskPath);
}

export async function sendStoredFilePreview(req, res, file) {
  const safeName = path.basename(file.storedName);
  res.setHeader('Cache-Control', 'no-store');

  if (isSupabaseConfigured()) {
    const { data, error } = await getSupabase()
      .storage.from(getBucketName())
      .createSignedUrl(safeName, 120);
    if (error || !data?.signedUrl) {
      return res.status(404).json({ error: 'File data missing from storage' });
    }
    return res.redirect(302, data.signedUrl);
  }

  const diskPath = resolveLocalPath(safeName);
  if (!fs.existsSync(diskPath)) {
    return res.status(404).json({ error: 'File data missing from storage' });
  }

  const stat = fs.statSync(diskPath);
  const total = stat.size;
  const range = req.headers.range;
  const normalizedMime = (file.mimeType || 'application/octet-stream').toLowerCase().split(';')[0].trim();

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
  );
  if (SANDBOXED_PREVIEW_TYPES.has(normalizedMime)) {
    res.setHeader('Content-Security-Policy', 'sandbox');
  }

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
    if (Number.isNaN(start) || start < 0 || start >= total || end >= total || end < start) {
      return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', end - start + 1);
    return fs.createReadStream(diskPath, { start, end }).pipe(res);
  }

  res.setHeader('Content-Length', total);
  return fs.createReadStream(diskPath).pipe(res);
}

export async function sendStoredFileDownload(res, file) {
  const safeName = path.basename(file.storedName);
  res.setHeader('Cache-Control', 'no-store');

  if (isSupabaseConfigured()) {
    const { data, error } = await getSupabase()
      .storage.from(getBucketName())
      .createSignedUrl(safeName, 60, { download: file.originalName });
    if (error || !data?.signedUrl) {
      return res.status(404).json({ error: 'File data missing from storage' });
    }
    return res.redirect(302, data.signedUrl);
  }

  const diskPath = resolveLocalPath(safeName);
  if (!fs.existsSync(diskPath)) {
    return res.status(404).json({ error: 'File data missing from storage' });
  }

  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
  );
  res.setHeader('Content-Length', file.size);
  return fs.createReadStream(diskPath).pipe(res);
}
