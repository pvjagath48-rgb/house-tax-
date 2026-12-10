import { randomUUID } from 'node:crypto';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { communicationService } from '../services/communication.service.js';

export async function runEmailRetryJob(instanceId = `inst-${randomUUID().slice(0, 8)}`) {
  const adminClient = getSupabaseAdminClient();
  const acquired = await notificationRepository.acquireJobLock(
    adminClient,
    'email-retry-job',
    instanceId,
    180_000,
  );
  if (!acquired) {
    return { skipped: true, reason: 'lock_held' as const };
  }

  let attempted = 0;
  let succeeded = 0;

  try {
    const dueDeliveries = await notificationRepository.listRetryEligibleDeliveries(
      adminClient,
      new Date().toISOString(),
    );

    for (const row of dueDeliveries) {
      attempted += 1;
      const updated = await communicationService.attemptDeliveryRetry(row);
      if (updated.delivery_status === 'sent') succeeded += 1;
    }

    const summary = { attempted, succeeded, executedAt: new Date().toISOString() };
    await notificationRepository.releaseJobLock(
      adminClient,
      'email-retry-job',
      'completed',
      summary,
    );
    logger.info(summary, 'Email retry job completed');
    return { skipped: false, ...summary };
  } catch (err) {
    await notificationRepository.releaseJobLock(adminClient, 'email-retry-job', 'failed', {
      error: err instanceof Error ? err.message : 'Retry job failed',
    });
    logger.error(
      { error: err instanceof Error ? err.message : 'Retry job failed' },
      'Email retry job failed',
    );
    throw err;
  }
}
