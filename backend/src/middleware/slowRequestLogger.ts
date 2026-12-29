import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { logger } from '../config/logger.js';

const SLOW_REQUEST_MS = 750;

export const slowRequestLogger: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const startedAt = process.hrtime.bigint();
  let logged = false;

  const logIfSlow = () => {
    if (logged) return;
    logged = true;
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    if (durationMs < SLOW_REQUEST_MS) return;

    logger.warn(
      {
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
      },
      'Slow HTTP request',
    );
  };

  res.once('finish', logIfSlow);
  res.once('close', logIfSlow);
  next();
};
