import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import User from '../models/User.js';
import Folder from '../models/Folder.js';
import File from '../models/File.js';
import Otp from '../models/Otp.js';
import { deletePhysicalFile, purgeExpiredItems } from '../utils/cleanup.js';
import { sendSupportEmail, setMailerTransporter } from '../utils/mailer.js';
import { setSupabaseClientForTest } from '../utils/storage.js';

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/flowfile_test';

let server;
let baseUrl;

let sentEmails = [];

before(async () => {
  await mongoose.connect(TEST_MONGO_URI);
  await Promise.all([
    User.deleteMany({}),
    Folder.deleteMany({}),
    File.deleteMany({}),
    Otp.deleteMany({}),
  ]);
  setMailerTransporter({
    sendMail: async (mail) => {
      sentEmails.push(mail);
      return { messageId: 'test-msg-id' };
    },
  });
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  setMailerTransporter(null);
  const remainingFiles = await File.find({}).select('storedName');
  await Promise.all(remainingFiles.map((f) => deletePhysicalFile(f.storedName)));
  await Promise.all([
    User.deleteMany({}),
    Folder.deleteMany({}),
    File.deleteMany({}),
    Otp.deleteMany({}),
  ]);
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('FlowFile API Integration Tests', () => {
  let guestToken;
  let guestRootShortId;
  let uploadedFolderShortId;
  let uploadedFileId;

  it('GET /api/health returns ok', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, 'ok');
  });

  it('POST /api/auth/guest creates a guest user and root folder with 7d token', async () => {
    const res = await fetch(`${baseUrl}/api/auth/guest`, { method: 'POST' });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.ok(data.token);
    assert.equal(data.user.isGuest, true);
    assert.ok(data.user.rootFolderShortId);

    const payload = JSON.parse(Buffer.from(data.token.split('.')[1], 'base64url').toString('utf8'));
    assert.equal(payload.exp - payload.iat, 7 * 24 * 60 * 60);

    guestToken = data.token;
    guestRootShortId = data.user.rootFolderShortId;
  });

  it('POST /api/files/upload uploads a file and creates a share folder', async () => {
    const form = new FormData();
    form.append('files', new Blob(['Hello FlowFile!'], { type: 'text/plain' }), 'hello.txt');

    const res = await fetch(`${baseUrl}/api/files/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${guestToken}` },
      body: form,
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.ok(data.folder.shortId);
    assert.equal(data.files.length, 1);
    assert.equal(data.files[0].name, 'hello.txt');

    uploadedFolderShortId = data.folder.shortId;
    uploadedFileId = data.files[0].id;
  });

  it('GET /api/files/:id/preview and download stream the uploaded file', async () => {
    const previewRes = await fetch(`${baseUrl}/api/files/${uploadedFileId}/preview`);
    assert.equal(previewRes.status, 200);
    assert.equal(await previewRes.text(), 'Hello FlowFile!');

    const rangeRes = await fetch(`${baseUrl}/api/files/${uploadedFileId}/preview`, {
      headers: { Range: 'bytes=0-4' },
    });
    assert.equal(rangeRes.status, 206);
    assert.equal(await rangeRes.text(), 'Hello');

    const dlRes = await fetch(`${baseUrl}/api/files/${uploadedFileId}/download`);
    assert.equal(dlRes.status, 200);
    assert.equal(await dlRes.text(), 'Hello FlowFile!');
  });

  it('PATCH /api/folders/:id protects folder with password and enforces unlock', async () => {
    const folderRes = await fetch(`${baseUrl}/api/folders/${uploadedFolderShortId}`, {
      headers: { Authorization: `Bearer ${guestToken}` },
    });
    const folderData = await folderRes.json();

    const patchRes = await fetch(`${baseUrl}/api/folders/${folderData.folder.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${guestToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: 'secret123' }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal((await patchRes.json()).folder.hasPassword, true);

    // Public unauthenticated access without password fails with 401
    const lockedRes = await fetch(`${baseUrl}/api/folders/${uploadedFolderShortId}`);
    assert.equal(lockedRes.status, 401);

    // Access with header password succeeds
    const unlockedRes = await fetch(`${baseUrl}/api/folders/${uploadedFolderShortId}`, {
      headers: { 'x-folder-password': 'secret123' },
    });
    assert.equal(unlockedRes.status, 200);
    const unlockedData = await unlockedRes.json();
    assert.equal(unlockedData.files.length, 1);
  });

  it('GET /api/folders/:shortId/download streams a valid ZIP archive', async () => {
    const zipRes = await fetch(`${baseUrl}/api/folders/${uploadedFolderShortId}/download`, {
      headers: { 'x-folder-password': 'secret123' },
    });
    assert.equal(zipRes.status, 200);
    assert.equal(zipRes.headers.get('content-type'), 'application/zip');
    const buf = new Uint8Array(await zipRes.arrayBuffer());
    // ZIP local file header magic bytes PK\x03\x04
    assert.equal(buf[0], 0x50);
    assert.equal(buf[1], 0x4b);
  });

  it('Individual files in private root can be made public and shared via /api/files/share/:shortId', async () => {
    const form = new FormData();
    form.append('files', new Blob(['Private root file'], { type: 'text/plain' }), 'solo.txt');
    form.append('folderShortId', guestRootShortId);

    const upRes = await fetch(`${baseUrl}/api/files/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${guestToken}` },
      body: form,
    });
    assert.equal(upRes.status, 201);
    const upData = await upRes.json();
    const soloFile = upData.files[0];
    assert.equal(soloFile.isPublic, false);

    // Unauthenticated share access is initially forbidden
    const deniedRes = await fetch(`${baseUrl}/api/files/share/${soloFile.shortId}`);
    assert.equal(deniedRes.status, 403);

    // Owner toggles file to public
    const patchRes = await fetch(`${baseUrl}/api/files/${soloFile.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${guestToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isPublic: true }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal((await patchRes.json()).file.isPublic, true);

    // Public visitor can now inspect and download the file
    const okRes = await fetch(`${baseUrl}/api/files/share/${soloFile.shortId}`);
    assert.equal(okRes.status, 200);
    const dlRes = await fetch(`${baseUrl}/api/files/${soloFile.id}/download`);
    assert.equal(dlRes.status, 200);
    assert.equal(await dlRes.text(), 'Private root file');
  });

  it('POST /api/auth/send-otp sends formatted HTML OTP and /api/auth/register verifies OTP', async () => {
    sentEmails = [];
    const otpRes = await fetch(`${baseUrl}/api/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'adwaith', email: 'adwaith@example.com' }),
    });
    assert.equal(otpRes.status, 200);
    assert.equal(sentEmails.length, 1);

    const mail = sentEmails[0];
    assert.equal(mail.to, 'adwaith@example.com');
    assert.ok(mail.html.includes('Verify your email address'));
    assert.ok(mail.html.includes('adwaith'));
    const otpMatch = mail.text.match(/\b(\d{6})\b/);
    assert.ok(otpMatch, 'OTP code should be present in email text');
    const code = otpMatch[1];

    // Wrong OTP is rejected
    const badRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${guestToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'adwaith',
        email: 'adwaith@example.com',
        password: 'password123',
        otp: '000000',
      }),
    });
    assert.equal(badRes.status, 400);

    // Valid OTP upgrades guest account while preserving files
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${guestToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'adwaith',
        email: 'adwaith@example.com',
        password: 'password123',
        otp: code,
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.isGuest, false);
    assert.equal(data.user.emailVerified, true);
    assert.equal(data.user.rootFolderShortId, guestRootShortId);
    const regPayload = JSON.parse(Buffer.from(data.token.split('.')[1], 'base64url').toString('utf8'));
    assert.equal(regPayload.exp - regPayload.iat, 30 * 24 * 60 * 60);
    guestToken = data.token;
  });

  it('GET /api/auth/config exposes googleClientId and POST /api/auth/google checks configuration', async () => {
    const cfgRes = await fetch(`${baseUrl}/api/auth/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.ok('googleClientId' in cfg);

    if (!process.env.GOOGLE_CLIENT_ID) {
      const gRes = await fetch(`${baseUrl}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: 'fake-token' }),
      });
      assert.equal(gRes.status, 503);
    }
  });

  it('Expired folders return 410 Gone and are purged by cleanup', async () => {
    const pastDate = new Date(Date.now() - 60_000);
    const folderDoc = await Folder.findOne({ shortId: uploadedFolderShortId });
    folderDoc.expiresAt = pastDate;
    await folderDoc.save();

    const res = await fetch(`${baseUrl}/api/folders/${uploadedFolderShortId}`);
    assert.equal(res.status, 410);

    const purged = await purgeExpiredItems();
    assert.equal(purged.purgedFolders, 1);
  });

  it('Security scanner rejects .exe, disguised ELF binaries, and EICAR malware signatures', async () => {
    // 1. Blocked executable extension
    const exeForm = new FormData();
    exeForm.append('files', new Blob(['dummy'], { type: 'application/octet-stream' }), 'malware.exe');
    const exeRes = await fetch(`${baseUrl}/api/files/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${guestToken}` },
      body: exeForm,
    });
    assert.equal(exeRes.status, 422);

    // 2. ELF binary disguised as .png
    const elfBytes = new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00]);
    const elfForm = new FormData();
    elfForm.append('files', new Blob([elfBytes], { type: 'image/png' }), 'disguised.png');
    const elfRes = await fetch(`${baseUrl}/api/files/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${guestToken}` },
      body: elfForm,
    });
    assert.equal(elfRes.status, 422);
    const elfBody = await elfRes.json();
    assert.match(elfBody.error, /ELF/i);

    // 3. EICAR standard antivirus test signature inside a .txt file
    const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
    const eicarForm = new FormData();
    eicarForm.append('files', new Blob([eicar], { type: 'text/plain' }), 'eicar.txt');
    const eicarRes = await fetch(`${baseUrl}/api/files/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${guestToken}` },
      body: eicarForm,
    });
    assert.equal(eicarRes.status, 422);
    const eicarBody = await eicarRes.json();
    assert.match(eicarBody.error, /EICAR/i);
  });

  it('Upload rejects files exceeding MAX_FILE_SIZE_MB with 413', async () => {
    const prevLimit = process.env.MAX_FILE_SIZE_MB;
    process.env.MAX_FILE_SIZE_MB = '0.001'; // ~1 KB
    try {
      const bigForm = new FormData();
      bigForm.append('files', new Blob(['a'.repeat(5000)], { type: 'text/plain' }), 'big.txt');
      const res = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${guestToken}` },
        body: bigForm,
      });
      assert.equal(res.status, 413);
    } finally {
      if (prevLimit === undefined) delete process.env.MAX_FILE_SIZE_MB;
      else process.env.MAX_FILE_SIZE_MB = prevLimit;
    }
  });

  it('Rate limiting emits standard RateLimit headers and blocks excessive OTP requests with 429', async () => {
    const prevOtpMax = process.env.RATE_LIMIT_OTP_MAX;
    process.env.RATE_LIMIT_OTP_MAX = '2';
    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.ok(healthRes.headers.get('ratelimit') || healthRes.headers.get('ratelimit-policy'));

      // 1st OTP request (already sent once earlier in suite, so up to 2 allowed)
      const r1 = await fetch(`${baseUrl}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'adwaith@example.com' }),
      });
      // Either 409 (already exists) or 429 depending on prior count; send one more to guarantee 429
      assert.ok([409, 429].includes(r1.status));

      const r2 = await fetch(`${baseUrl}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'adwaith@example.com' }),
      });
      assert.equal(r2.status, 429);
    } finally {
      if (prevOtpMax === undefined) delete process.env.RATE_LIMIT_OTP_MAX;
      else process.env.RATE_LIMIT_OTP_MAX = prevOtpMax;
    }
  });

  it('Emits security headers and handles invalid ObjectIds cleanly with 404', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');

    const badIdRes = await fetch(`${baseUrl}/api/files/not-a-valid-id/preview`);
    assert.equal(badIdRes.status, 404);
  });

  it('Supabase storage adapter handles upload, signed URL redirect, ZIP stream, and delete', async () => {
    const bucketObjects = new Map();
    const mockSupabase = {
      storage: {
        from: () => ({
          upload: async (key, stream) => {
            const chunks = [];
            for await (const chunk of stream) {
              chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            }
            bucketObjects.set(key, Buffer.concat(chunks));
            return { error: null };
          },
          createSignedUrl: async (key, _expiresIn, opts = {}) => {
            if (!bucketObjects.has(key)) return { data: null, error: new Error('Not found') };
            const dl = opts.download ? `&download=${encodeURIComponent(opts.download)}` : '';
            return { data: { signedUrl: `https://mock.supabase.local/storage/v1/object/sign/${key}?token=abc${dl}` }, error: null };
          },
          download: async (key) => {
            const buf = bucketObjects.get(key);
            if (!buf) return { data: null, error: new Error('Not found') };
            return { data: new Blob([buf]), error: null };
          },
          remove: async (keys) => {
            for (const key of keys) bucketObjects.delete(key);
            return { error: null };
          },
        }),
      },
    };

    setSupabaseClientForTest(mockSupabase);
    try {
      const form = new FormData();
      form.append('files', new Blob(['Cloud payload!'], { type: 'text/plain' }), 'cloud.txt');

      const upRes = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${guestToken}` },
        body: form,
      });
      assert.equal(upRes.status, 201);
      const upData = await upRes.json();
      const cloudFile = upData.files[0];
      assert.equal(bucketObjects.size, 1);

      const previewRes = await fetch(`${baseUrl}/api/files/${cloudFile.id}/preview`, {
        redirect: 'manual',
      });
      assert.equal(previewRes.status, 302);
      assert.match(previewRes.headers.get('location'), /^https:\/\/mock\.supabase\.local\/storage\/v1\/object\/sign\//);

      const dlRes = await fetch(`${baseUrl}/api/files/${cloudFile.id}/download`, {
        redirect: 'manual',
      });
      assert.equal(dlRes.status, 302);
      assert.match(dlRes.headers.get('location'), /download=cloud\.txt/);

      const zipRes = await fetch(`${baseUrl}/api/folders/${upData.folder.shortId}/download`);
      assert.equal(zipRes.status, 200);
      const zipBuf = new Uint8Array(await zipRes.arrayBuffer());
      assert.equal(zipBuf[0], 0x50);
      assert.equal(zipBuf[1], 0x4b);

      const delRes = await fetch(`${baseUrl}/api/files/${cloudFile.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${guestToken}` },
      });
      assert.equal(delRes.status, 200);
      assert.equal(bucketObjects.size, 0);
    } finally {
      setSupabaseClientForTest(null);
    }
  });

  it('POST /api/support validates input and emails bug/feature reports to SMTP recipient', async () => {
    sentEmails = [];

    const badRes = await fetch(`${baseUrl}/api/support`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'bug', subject: 'Hi', message: 'too short' }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/support`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${guestToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        category: 'feature',
        email: 'reporter@example.com',
        subject: 'Add dark mode toggle',
        message: 'Would love a quick theme toggle in the top bar.',
      }),
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assert.equal(data.sent, true);
    assert.equal(sentEmails.length, 1);
    assert.match(sentEmails[0].subject, /\[FlowFile Feature Suggestion\] Add dark mode toggle/);
    assert.equal(sentEmails[0].replyTo, 'reporter@example.com');
    assert.ok(sentEmails[0].html.includes('Feature Suggestion'));
  });

  it('Mailer uses Brevo HTTPS API when BREVO_API_KEY is set', async () => {
    const prevFetch = globalThis.fetch;
    const prevKey = process.env.BREVO_API_KEY;
    const prevSupport = process.env.SUPPORT_EMAIL;
    const prevFrom = process.env.EMAIL_FROM;
    const calls = [];

    setMailerTransporter(null);
    process.env.BREVO_API_KEY = 'test-brevo-key';
    process.env.SUPPORT_EMAIL = 'owner@example.com';
    process.env.EMAIL_FROM = 'FlowFile <owner@example.com>';
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ messageId: 'brevo-123' }), { status: 201 });
    };

    try {
      await sendSupportEmail({
        category: 'bug',
        subject: 'Upload stalled',
        message: 'Testing Brevo HTTPS delivery path.',
        replyToEmail: 'user@example.com',
        user: null,
      });

      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email');
      assert.equal(calls[0].init.headers['api-key'], 'test-brevo-key');
      const body = JSON.parse(calls[0].init.body);
      assert.deepEqual(body.sender, { name: 'FlowFile', email: 'owner@example.com' });
      assert.deepEqual(body.to, [{ email: 'owner@example.com' }]);
      assert.deepEqual(body.replyTo, { email: 'user@example.com' });
    } finally {
      globalThis.fetch = prevFetch;
      if (prevKey === undefined) delete process.env.BREVO_API_KEY;
      else process.env.BREVO_API_KEY = prevKey;
      if (prevSupport === undefined) delete process.env.SUPPORT_EMAIL;
      else process.env.SUPPORT_EMAIL = prevSupport;
      if (prevFrom === undefined) delete process.env.EMAIL_FROM;
      else process.env.EMAIL_FROM = prevFrom;
      setMailerTransporter({
        sendMail: async (mail) => {
          sentEmails.push(mail);
          return { messageId: 'test-msg-id' };
        },
      });
    }
  });
});
