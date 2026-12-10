import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdminClient } from '../config/supabase.js';

export async function getHealth(req: Request, res: Response): Promise<void> {
  const checks: Record<string, 'healthy' | 'unhealthy' | 'not_checked'> = {
    api: 'healthy',
    database: 'not_checked',
  };

  try {
    const adminClient = getSupabaseAdminClient();
    const { error } = await adminClient.from('wards').select('id').limit(1);
    checks.database = error ? 'unhealthy' : 'healthy';
  } catch {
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
