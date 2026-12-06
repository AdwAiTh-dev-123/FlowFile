import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import Folder from '../models/Folder.js';
import Otp from '../models/Otp.js';
import { optionalAuth, requireAuth, signToken } from '../middleware/auth.js';
import { authLimiter, otpLimiter } from '../middleware/rateLimit.js';
import { getUploadLimits } from '../middleware/upload.js';
import { sendOtpEmail } from '../utils/mailer.js';

const router = express.Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createGuestAccount() {
  const randomDigits = Math.floor(100000000 + Math.random() * 900000000);
  const user = new User({
    username: `Guest ${randomDigits}`,
    isGuest: true,
    avatarSeed: nanoid(12),
  });

  const rootFolder = await Folder.create({
    shortId: nanoid(8),
    name: 'root',
    ownerId: user._id,
    isRoot: true,
    isPublic: false,
  });

  user.rootFolderId = rootFolder._id;
  await user.save();

  return { user, rootFolder };
}

function formatUser(user, rootFolderShortId) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email || null,
    emailVerified: Boolean(user.emailVerified),
    isGuest: user.isGuest,
    avatarSeed: user.avatarSeed,
    rootFolderId: user.rootFolderId ? user.rootFolderId.toString() : null,
    rootFolderShortId: rootFolderShortId || null,
    createdAt: user.createdAt,
  };
}

router.get('/config', (_req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
    limits: getUploadLimits(),
  });
});

router.post('/guest', authLimiter, async (_req, res, next) => {
  try {
    const { user, rootFolder } = await createGuestAccount();
    const token = signToken(user);
    res.status(201).json({
      token,
      user: formatUser(user, rootFolder.shortId),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/send-otp', otpLimiter, async (req, res, next) => {
  try {
    const { email, username } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await Otp.findOneAndUpdate(
      { email: normalizedEmail },
      { email: normalizedEmail, otpHash, expiresAt, attempts: 0 },
      { upsert: true, new: true }
    );

    await sendOtpEmail({
      to: normalizedEmail,
      otp,
      username: username?.trim() || normalizedEmail.split('@')[0],
    });

    res.json({ sent: true, email: normalizedEmail });
  } catch (err) {
    next(err);
  }
});

router.post('/register', authLimiter, optionalAuth, async (req, res, next) => {
  try {
    const { username, email, password, otp, upgradeGuest = true } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!username?.trim() || !normalizedEmail || !EMAIL_REGEX.test(normalizedEmail) || !password || password.length < 6) {
      return res.status(400).json({
        error: 'Username, valid email, and password (min 6 characters) are required',
      });
    }

    if (!otp || String(otp).trim().length !== 6) {
      return res.status(400).json({ error: 'A valid 6-digit verification code is required' });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const otpRecord = await Otp.findOne({ email: normalizedEmail });
    if (!otpRecord || otpRecord.expiresAt <= new Date()) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
    }

    if (otpRecord.attempts >= 5) {
      return res.status(429).json({ error: 'Too many invalid attempts. Please request a new code.' });
    }

    const otpValid = await bcrypt.compare(String(otp).trim(), otpRecord.otpHash);
    if (!otpValid) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    await Otp.deleteOne({ _id: otpRecord._id });

    const passwordHash = await bcrypt.hash(password, 10);

    if (upgradeGuest && req.user?.isGuest) {
      const user = await User.findById(req.user._id);
      if (user) {
        user.username = username.trim();
        user.email = normalizedEmail;
        user.passwordHash = passwordHash;
        user.emailVerified = true;
        user.isGuest = false;
        await user.save();

        const rootFolder = await Folder.findById(user.rootFolderId).select('shortId');
        return res.json({
          token: signToken(user),
          user: formatUser(user, rootFolder?.shortId),
        });
      }
    }

    const user = new User({
      username: username.trim(),
      email: normalizedEmail,
      passwordHash,
      emailVerified: true,
      isGuest: false,
      avatarSeed: nanoid(12),
    });

    const rootFolder = await Folder.create({
      shortId: nanoid(8),
      name: 'root',
      ownerId: user._id,
      isRoot: true,
      isPublic: false,
    });

    user.rootFolderId = rootFolder._id;
    await user.save();

    res.status(201).json({
      token: signToken(user),
      user: formatUser(user, rootFolder.shortId),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const rootFolder = await Folder.findById(user.rootFolderId).select('shortId');
    res.json({
      token: signToken(user),
      user: formatUser(user, rootFolder?.shortId),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/google', authLimiter, optionalAuth, async (req, res, next) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(503).json({ error: 'Google Sign-In is not configured on the server' });
    }

    const { credential, upgradeGuest = true } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Google credential token is required' });
    }

    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });

    const payload = ticket.getPayload();
    if (!payload?.sub || !payload?.email) {
      return res.status(401).json({ error: 'Invalid Google token payload' });
    }

    const normalizedEmail = payload.email.toLowerCase();
    let user = await User.findOne({
      $or: [{ googleId: payload.sub }, { email: normalizedEmail }],
    });

    if (user) {
      if (!user.googleId) {
        user.googleId = payload.sub;
        user.emailVerified = Boolean(payload.email_verified ?? true);
        await user.save();
      }
      const rootFolder = await Folder.findById(user.rootFolderId).select('shortId');
      return res.json({
        token: signToken(user),
        user: formatUser(user, rootFolder?.shortId),
      });
    }

    if (upgradeGuest && req.user?.isGuest) {
      user = await User.findById(req.user._id);
      if (user) {
        user.username = payload.name || normalizedEmail.split('@')[0];
        user.email = normalizedEmail;
        user.googleId = payload.sub;
        user.emailVerified = Boolean(payload.email_verified ?? true);
        user.isGuest = false;
        await user.save();

        const rootFolder = await Folder.findById(user.rootFolderId).select('shortId');
        return res.json({
          token: signToken(user),
          user: formatUser(user, rootFolder?.shortId),
        });
      }
    }

    user = new User({
      username: payload.name || normalizedEmail.split('@')[0],
      email: normalizedEmail,
      googleId: payload.sub,
      emailVerified: Boolean(payload.email_verified ?? true),
      isGuest: false,
      avatarSeed: nanoid(12),
    });

    const rootFolder = await Folder.create({
      shortId: nanoid(8),
      name: 'root',
      ownerId: user._id,
      isRoot: true,
      isPublic: false,
    });

    user.rootFolderId = rootFolder._id;
    await user.save();

    res.status(201).json({
      token: signToken(user),
      user: formatUser(user, rootFolder.shortId),
    });
  } catch (err) {
    if (err.message?.includes('Token') || err.message?.includes('Wrong recipient')) {
      return res.status(401).json({ error: 'Invalid Google credential' });
    }
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const rootFolder = await Folder.findById(req.user.rootFolderId).select('shortId');
    res.json({ user: formatUser(req.user, rootFolder?.shortId) });
  } catch (err) {
    next(err);
  }
});

export default router;
