import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';

export async function getHealth(req: Request, res: Response): Promise<void> {
  const checks: Record<string, 'healthy' | 'unhealthy' | 'not_checked'> = {
    api: 'healthy',
    database: 'not_checked',
  };

  try {
    const adminClient = getSupabaseAdminClient();
    const databaseCheck = adminClient.from('wards').select('id').limit(1);
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const { error } = await Promise.race([
      databaseCheck,
      new Promise<{ error: { code: string; message: string } }>((resolve) => {
        timeoutId = setTimeout(
          () =>
            resolve({
              error: {
                code: 'HEALTH_CHECK_TIMEOUT',
                message: 'Database health check timed out',
              },
            }),
          1500,
        );
      }),
    ]).finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    });
    checks.database = error ? 'unhealthy' : 'healthy';
    if (error) {
      logger.error({ code: error.code, message: error.message }, 'Health check database query failed');
    }
  } catch (error) {
    logger.error(
      { error: error instanceof Error ? { name: error.name, message: error.message } : 'Unknown error' },
      'Health check database connection failed',
    );
    checks.database = 'unhealthy';
  }

  const overall = checks.database === 'healthy' ? 'healthy' : 'degraded';
  const statusCode = overall === 'healthy' ? 200 : 503;

  res.status(statusCode).json({
    success: overall === 'healthy',
    message: overall === 'healthy' ? 'NIVARA API is healthy' : 'NIVARA API is degraded',
    environment: env.NODE_ENV,
    status: overall,
    checks,
    requestId: req.requestId,
  });
}
