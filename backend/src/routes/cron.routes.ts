import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { runNotificationCleanupJob } from '../jobs/notification-cleanup.job.js';
import { runReportCleanupJob } from '../jobs/report-cleanup.job.js';
import { runTaxReminderJob } from '../jobs/tax-reminder.job.js';
import { asyncHandler } from '../middleware/validate.js';

export const cronRouter = Router();

cronRouter.use((req, res, next) => {
  if (!env.CRON_SECRET) {
    res.status(503).json({ message: 'Cron authentication is not configured' });
    return;
  }

  const authorization = req.header('authorization') ?? '';
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  const received = Buffer.from(authorization);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    res.status(401).json({ message: 'Unauthorized cron request' });
    return;
  }

  next();
});

cronRouter.get(
  '/tax-reminders',
  asyncHandler(async (_req, res) => {
    res.status(200).json({ data: await runTaxReminderJob() });
  }),
);

cronRouter.get(
  '/notification-cleanup',
  asyncHandler(async (_req, res) => {
    res.status(200).json({ data: await runNotificationCleanupJob() });
  }),
);

cronRouter.get(
  '/report-cleanup',
  asyncHandler(async (_req, res) => {
    res.status(200).json({ data: await runReportCleanupJob() });
  }),
);
