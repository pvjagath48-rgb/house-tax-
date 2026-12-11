import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  AppError,
} from './errors.js';

interface PostgrestErrorLike {
  code?: string;
  message?: string;
  details?: string | null;
}

export function mapDatabaseError(
  error: unknown,
  fallbackMessage = 'Database operation failed',
): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const dbErr = error as PostgrestErrorLike | null;
  if (!dbErr || typeof dbErr !== 'object') {
    return new AppError(fallbackMessage, 500, 'DATABASE_ERROR');
  }

  switch (dbErr.code) {
    case '23505':
      return new ConflictError('A conflicting record already exists');
    case '23503':
      return new BadRequestError('Referenced record does not exist', 'FOREIGN_KEY_VIOLATION');
    case '23514':
      return new BadRequestError('Data constraint check failed', 'CHECK_CONSTRAINT_VIOLATION');
    case '22P02':
      return new BadRequestError('Invalid identifier format', 'INVALID_IDENTIFIER');
    case '42501':
      if (dbErr.message?.toLowerCase().includes('row-level security')) {
        return new ForbiddenError('Row-level security policy denied this operation');
      }
      return new AppError('Database role is missing required privileges', 500, 'DATABASE_PERMISSION_DENIED');
    case 'PGRST116':
      return new NotFoundError('Requested record not found');
    default:
      return new AppError(fallbackMessage, 500, 'DATABASE_ERROR');
  }
}
