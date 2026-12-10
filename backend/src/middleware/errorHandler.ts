import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

interface ErrorResponse {
  success: false;
  message: string;
  code: string;
  errors: Array<{ path?: string; message: string }>;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    const payload: ErrorResponse = {
      success: false,
      message: 'Request validation failed',
      code: 'VALIDATION_ERROR',
      errors: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    };
    res.status(400).json(payload);
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size of 5 MB'
        : err.message;
    const payload: ErrorResponse = {
      success: false,
      message,
      code: 'FILE_UPLOAD_ERROR',
      errors: [{ path: err.field ?? 'file', message }],
    };
    res.status(400).json(payload);
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    const payload: ErrorResponse = {
      success: false,
      message: 'Malformed JSON request body',
      code: 'INVALID_JSON',
      errors: [{ message: 'Malformed JSON request body' }],
    };
    res.status(400).json(payload);
    return;
  }

  if (err instanceof AppError) {
    if (!err.isOperational || err.statusCode >= 500) {
      logger.error({ err, path: req.originalUrl, method: req.method }, err.message);
    }
    const payload: ErrorResponse = {
      success: false,
      message: err.message,
      code: err.code,
      errors: err.errors,
    };
    res.status(err.statusCode).json(payload);
    return;
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled server error');
  const payload: ErrorResponse = {
    success: false,
    message: 'An unexpected error occurred',
    code: 'INTERNAL_SERVER_ERROR',
    errors: [],
  };
  res.status(500).json(payload);
}
