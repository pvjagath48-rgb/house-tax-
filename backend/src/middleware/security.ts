import { createRequire } from 'node:module';
import type { RequestHandler } from 'express';

const require = createRequire(import.meta.url);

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

const helmet = require('helmet') as () => RequestHandler;
const rateLimit = require('express-rate-limit') as (
  options: RateLimitOptions,
) => RequestHandler;

export const securityHeaders = helmet();

export function createRateLimit(options: RateLimitOptions): RequestHandler {
  return rateLimit(options);
}
