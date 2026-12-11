import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import type { RequestHandler } from 'express';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  standardHeaders: boolean;
  legacyHeaders: boolean;
  message?: {
    success: boolean;
    message: string;
    code: string;
    errors: string[];
  };
}

export const securityHeaders = helmet();

export function createRateLimit(options: RateLimitOptions): RequestHandler {
  return rateLimit(options);
}
