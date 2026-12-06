import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const EICAR_SIGNATURE = Buffer.from(
  'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'
);

export const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.dll', '.sys', '.drv', '.scr', '.pif', '.com', '.bat', '.cmd',
  '.msi', '.msp', '.vbs', '.vbe', '.jse', '.wsf', '.wsh', '.ps1', '.psm1',
  '.hta', '.cpl', '.inf', '.reg', '.lnk', '.app', '.deb', '.rpm', '.jar',
]);

export const BLOCKED_MIME_TYPES = new Set([
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-dosexec',
  'application/x-executable',
  'application/x-elf',
  'application/x-sharedlib',
  'application/x-sh',
  'application/x-bat',
  'application/x-csh',
  'text/x-msdos-batch',
  'application/hta',
  'application/java-archive',
]);

const IMAGE_OR_DOC_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.pdf', '.mp3', '.mp4', '.wav',
]);

function isPeExecutable(buf) {
  if (buf.length < 0x40) return false;
  if (buf[0] !== 0x4d || buf[1] !== 0x5a) return false; // 'MZ'
  const peOffset = buf.readUInt32LE(0x3c);
  if (peOffset + 4 > buf.length) return false;
  return (
    buf[peOffset] === 0x50 &&
    buf[peOffset + 1] === 0x45 &&
    buf[peOffset + 2] === 0x00 &&
    buf[peOffset + 3] === 0x00
  );
}

function isElfExecutable(buf) {
  return (
    buf.length >= 4 &&
    buf[0] === 0x7f &&
    buf[1] === 0x45 &&
    buf[2] === 0x4c &&
    buf[3] === 0x46
  );
}

function isMachOExecutable(buf) {
  if (buf.length < 4) return false;
  const magic = buf.readUInt32BE(0);
  return (
    magic === 0xfeedface ||
    magic === 0xfeedfacf ||
    magic === 0xcefaedfe ||
    magic === 0xcffaedfe
  );
}

async function scanChunksForMalware(diskPath) {
  const handle = await fs.open(diskPath, 'r');
  try {
    const chunkSize = 64 * 1024;
    const overlap = EICAR_SIGNATURE.length;
    const buf = Buffer.alloc(chunkSize + overlap);
    let carry = Buffer.alloc(0);
    let isFirstChunk = true;

    while (true) {
      const { bytesRead } = await handle.read(buf, 0, chunkSize, null);
      if (bytesRead === 0) break;

      const slice = buf.subarray(0, bytesRead);
      if (isFirstChunk) {
        isFirstChunk = false;
        if (isPeExecutable(slice)) {
          return { safe: false, reason: 'Windows PE executable binary detected' };
        }
        if (isElfExecutable(slice)) {
          return { safe: false, reason: 'Linux ELF executable binary detected' };
        }
        if (isMachOExecutable(slice)) {
          return { safe: false, reason: 'macOS Mach-O executable binary detected' };
        }
      }

      const combined = carry.length > 0 ? Buffer.concat([carry, slice]) : slice;
      if (combined.includes(EICAR_SIGNATURE)) {
        return { safe: false, reason: 'Malware signature (EICAR) detected' };
      }

      carry = combined.subarray(Math.max(0, combined.length - overlap));
    }

    return { safe: true };
  } finally {
    await handle.close();
  }
}

async function runOptionalClamAv(diskPath) {
  if (process.env.ENABLE_CLAMAV !== 'true') return { safe: true };
  try {
    await execFileAsync('clamscan', ['--no-summary', diskPath], { timeout: 30_000 });
    return { safe: true };
  } catch (err) {
    // clamscan exits with code 1 when a virus is found
    if (err.code === 1) {
      return { safe: false, reason: 'ClamAV detected malware in uploaded file' };
    }
    return { safe: true };
  }
}

/**
 * Validates file extension, declared MIME type, magic-byte binary signatures,
 * EICAR test signatures, and optional ClamAV scan.
 */
export async function scanUploadedFile({ diskPath, originalName, mimeType }) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { safe: false, reason: `File extension "${ext}" is blocked for security reasons` };
  }

  const normalizedMime = (mimeType || '').toLowerCase().split(';')[0].trim();
  if (BLOCKED_MIME_TYPES.has(normalizedMime)) {
    return { safe: false, reason: `MIME type "${normalizedMime}" is blocked for security reasons` };
  }

  const headerBuf = Buffer.alloc(512);
  const fh = await fs.open(diskPath, 'r');
  try {
    const { bytesRead } = await fh.read(headerBuf, 0, 512, 0);
    const headStr = headerBuf.subarray(0, bytesRead).toString('utf8');
    if (IMAGE_OR_DOC_EXTENSIONS.has(ext) && headStr.startsWith('#!')) {
      return { safe: false, reason: `Executable script disguised as "${ext}" detected` };
    }
  } finally {
    await fh.close();
  }

  const chunkResult = await scanChunksForMalware(diskPath);
  if (!chunkResult.safe) return chunkResult;

  return runOptionalClamAv(diskPath);
}
