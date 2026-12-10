import { randomUUID } from 'node:crypto';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { reportService } from '../services/report.service.js';

export async function runReportCleanupJob(instanceId = `inst-${randomUUID().slice(0, 8)}`) {
  const adminClient = getSupabaseAdminClient();
  const acquired = await notificationRepository.acquireJobLock(
    adminClient,
    'report-cleanup-job',
    instanceId,
    180_000,
  );
  if (!acquired) {
    return { skipped: true, reason: 'lock_held' as const };
  }

  try {
    const result = await reportService.cleanupExpiredReports();
    const summary = {
      deletedCount: result.deletedCount,
      executedAt: new Date().toISOString(),
    };
    await notificationRepository.releaseJobLock(
      adminClient,
      'report-cleanup-job',
      'completed',
      summary,
    );
    logger.info(summary, 'Expired report cleanup job completed');
    return { skipped: false, ...summary };
  } catch (err) {
    await notificationRepository.releaseJobLock(adminClient, 'report-cleanup-job', 'failed', {
      error: err instanceof Error ? err.message : 'Report cleanup failed',
    });
    logger.error(
      { error: err instanceof Error ? err.message : 'Report cleanup failed' },
      'Expired report cleanup job failed',
    );
    throw err;
  }
}
