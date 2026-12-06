import express from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { supportLimiter } from '../middleware/rateLimit.js';
import { sendSupportEmail } from '../utils/mailer.js';

const router = express.Router();
const VALID_CATEGORIES = new Set(['bug', 'feature', 'other']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', supportLimiter, optionalAuth, async (req, res, next) => {
  try {
    const category = VALID_CATEGORIES.has(req.body?.category) ? req.body.category : 'other';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const replyToEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';

    if (subject.length < 3 || subject.length > 120) {
      return res.status(400).json({ error: 'Subject must be between 3 and 120 characters' });
    }

    if (message.length < 10 || message.length > 2000) {
      return res.status(400).json({ error: 'Message must be between 10 and 2000 characters' });
    }

    if (replyToEmail && !EMAIL_REGEX.test(replyToEmail)) {
      return res.status(400).json({ error: 'Please provide a valid reply-to email address' });
    }

    await sendSupportEmail({
      category,
      subject,
      message,
      replyToEmail: replyToEmail || req.user?.email || '',
      user: req.user || null,
    });

    res.json({ sent: true });
  } catch (err) {
    next(err);
  }
});

export default router;
