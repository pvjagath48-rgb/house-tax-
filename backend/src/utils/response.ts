import type { Response } from 'express';

export interface SuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
  meta: Record<string, unknown>;
}

export function sendSuccess<T>(
  res: Response,
  options: {
    statusCode?: number;
    message?: string;
    data: T;
    meta?: Record<string, unknown>;
  },
): void {
  const payload: SuccessEnvelope<T> = {
    success: true,
    message: options.message ?? 'Operation completed successfully',
    data: options.data,
    meta: options.meta ?? {},
  };
  res.status(options.statusCode ?? 200).json(payload);
}
