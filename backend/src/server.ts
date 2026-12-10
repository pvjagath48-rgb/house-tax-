import { app } from './app.js';
import { env, getEmailConfigStatus, getRazorpayConfigStatus } from './config/env.js';
import { logger } from './config/logger.js';
import { startBackgroundJobs, stopBackgroundJobs } from './jobs/index.js';

const razorpayStatus = getRazorpayConfigStatus(env);
const emailStatus = getEmailConfigStatus(env);

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      environment: env.NODE_ENV,
      razorpayConfigured: razorpayStatus.configured,
      razorpayMode: razorpayStatus.mode,
      razorpayWebhookConfigured: razorpayStatus.webhookConfigured,
      emailMode: emailStatus.mode,
      emailConfigured: emailStatus.configured,
    },
    'NIVARA API server listening',
  );
  for (const warning of [...razorpayStatus.warnings, ...emailStatus.warnings]) {
    logger.warn({ component: 'startup' }, warning);
  }
  startBackgroundJobs();
});

function shutdown(signal: string): void {
  logger.info({ signal }, 'Received shutdown signal, closing background jobs & HTTP server');
  stopBackgroundJobs();
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
