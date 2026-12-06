import express from 'express';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import User from '../models/User.js';
import Folder from '../models/Folder.js';
import { optionalAuth, requireAuth, signToken } from '../middleware/auth.js';

const router = express.Router();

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
    isGuest: user.isGuest,
    avatarSeed: user.avatarSeed,
    rootFolderId: user.rootFolderId ? user.rootFolderId.toString() : null,
    rootFolderShortId: rootFolderShortId || null,
    createdAt: user.createdAt,
  };
}

router.post('/guest', async (_req, res, next) => {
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

router.post('/register', optionalAuth, async (req, res, next) => {
  try {
    const { username, email, password, upgradeGuest = true } = req.body;

    if (!username?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({
        error: 'Username, valid email, and password (min 6 characters) are required',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Upgrade the active guest account so existing uploaded files stay attached
    if (upgradeGuest && req.user?.isGuest) {
      const user = await User.findById(req.user._id);
      if (user) {
        user.username = username.trim();
        user.email = normalizedEmail;
        user.passwordHash = passwordHash;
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

router.post('/login', async (req, res, next) => {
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

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const rootFolder = await Folder.findById(req.user.rootFolderId).select('shortId');
    res.json({ user: formatUser(req.user, rootFolder?.shortId) });
  } catch (err) {
    next(err);
  }
});

export default router;
