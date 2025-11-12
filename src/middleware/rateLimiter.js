import rateLimit from 'express-rate-limit';

export const rateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: process.env.RATE_LIMIT_MAX || 100, // 100 requests per minute
  message: {
    error: 'rate_limit_exceeded',
    message: 'Too many requests, please try again later',
    code: 'ERR_RATE_LIMIT'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

