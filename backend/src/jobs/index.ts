import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { runEmailRetryJob } from './email-retry.job.js';
import { runNotificationCleanupJob } from './notification-cleanup.job.js';
import { runReportCleanupJob } from './report-cleanup.job.js';
import { runTaxReminderJob } from './tax-reminder.job.js';

const scheduledTasks: ScheduledTask[] = [];

export function startBackgroundJobs(): void {
  if (!env.CRON_ENABLED || env.NODE_ENV === 'test') {
    logger.info(
      { cronEnabled: env.CRON_ENABLED, nodeEnv: env.NODE_ENV },
      'Background cron scheduler skipped',
    );
    return;
  }

  scheduledTasks.push(
    cron.schedule('0 8 * * *', () => {
      void runTaxReminderJob().catch(() => undefined);
    }),
    cron.schedule('*/5 * * * *', () => {
      void runEmailRetryJob().catch(() => undefined);
    }),
    cron.schedule('30 2 * * *', () => {
      void runNotificationCleanupJob().catch(() => undefined);
    }),
    cron.schedule('0 3 * * *', () => {
      void runReportCleanupJob().catch(() => undefined);
    }),
  );

  logger.info({ jobCount: scheduledTasks.length }, 'Scheduled NIVARA background jobs');
}

export function stopBackgroundJobs(): void {
  while (scheduledTasks.length > 0) {
    const task = scheduledTasks.pop();
    task?.stop();
  }
}
