import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

let ephemeralDevSecret = null;

export function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

export function signToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), isGuest: user.isGuest },
    getJwtSecret(),
    { expiresIn: user.isGuest ? '7d' : '30d' }
  );
}

/**
 * Extracts and verifies JWT from Authorization header or ?token= query param.
 * Query param support allows direct browser media streaming/downloading of private files.
 */
async function resolveUserFromRequest(req) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = bearerToken || req.query?.token || null;

  if (!token) return null;

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findById(payload.userId).select('-passwordHash');
    return user || null;
  } catch {
    return null;
  }
}

export async function optionalAuth(req, _res, next) {
  req.user = await resolveUserFromRequest(req);
  next();
}

export async function requireAuth(req, res, next) {
  req.user = await resolveUserFromRequest(req);
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}
