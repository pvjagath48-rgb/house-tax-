import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { notificationRepository } from '../repositories/notification.repository.js';

export async function runNotificationCleanupJob(instanceId = `inst-${randomUUID().slice(0, 8)}`) {
  const adminClient = getSupabaseAdminClient();
  const acquired = await notificationRepository.acquireJobLock(
    adminClient,
    'notification-cleanup-job',
    instanceId,
    180_000,
  );
  if (!acquired) {
    return { skipped: true, reason: 'lock_held' as const };
  }

  try {
    const cutoffIso = new Date(
      Date.now() - env.NOTIFICATION_RETENTION_DAYS * 86_400_000,
    ).toISOString();

    const deletedCount = await notificationRepository.cleanupOldReadNotifications(
      adminClient,
      cutoffIso,
    );

    const summary = {
      deletedCount,
      retentionDays: env.NOTIFICATION_RETENTION_DAYS,
      executedAt: new Date().toISOString(),
    };
    await notificationRepository.releaseJobLock(
      adminClient,
      'notification-cleanup-job',
      'completed',
      summary,
    );
    logger.info(summary, 'Notification cleanup job completed');
    return { skipped: false, ...summary };
  } catch (err) {
    await notificationRepository.releaseJobLock(adminClient, 'notification-cleanup-job', 'failed', {
      error: err instanceof Error ? err.message : 'Cleanup failed',
    });
    logger.error(
      { error: err instanceof Error ? err.message : 'Cleanup failed' },
      'Notification cleanup job failed',
    );
    throw err;
  }
}
