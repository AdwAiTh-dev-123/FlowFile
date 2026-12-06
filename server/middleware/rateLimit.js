import rateLimit from 'express-rate-limit';

function buildLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    limit: () => Number(max()),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: message },
  });
}

export const apiLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: () => process.env.RATE_LIMIT_API_MAX || 300,
  message: 'Too many requests from this IP. Please try again in a few minutes.',
});

export const uploadLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: () => process.env.RATE_LIMIT_UPLOAD_MAX || 30,
  message: 'Upload rate limit exceeded. Please wait before uploading more files.',
});

export const authLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: () => process.env.RATE_LIMIT_AUTH_MAX || 20,
  message: 'Too many authentication attempts. Please try again later.',
});

export const otpLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: () => process.env.RATE_LIMIT_OTP_MAX || 5,
  message: 'Too many OTP requests. Please wait 15 minutes before requesting another code.',
});

export const supportLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: () => process.env.RATE_LIMIT_SUPPORT_MAX || 5,
  message: 'Too many support messages sent. Please try again in 15 minutes.',
});
