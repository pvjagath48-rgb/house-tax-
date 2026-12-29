import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { httpLogger } from './config/logger.js';
import { authenticateUser, requireAdmin } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { requestContext } from './middleware/requestContext.js';
import { createRateLimit, securityHeaders } from './middleware/security.js';
import { slowRequestLogger } from './middleware/slowRequestLogger.js';
import { adminRouter } from './routes/admin.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { cronRouter } from './routes/cron.routes.js';
import { documentRouter } from './routes/document.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { notificationRouter } from './routes/notification.routes.js';
import { paymentRouter } from './routes/payment.routes.js';
import { preferenceRouter } from './routes/preference.routes.js';
import { profileRouter } from './routes/profile.routes.js';
import { propertyRouter } from './routes/property.routes.js';
import { publicRouter } from './routes/public.routes.js';
import { receiptRouter } from './routes/receipt.routes.js';
import { assessmentRouter, taxRouter } from './routes/tax.routes.js';

export function createApp() {
  const app = express();

  // Vercel terminates TLS and forwards requests through one trusted proxy.
  // Trusting only that hop lets Express use the real client IP safely.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(requestContext);
  app.use(slowRequestLogger);
  app.use(securityHeaders);

  const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter((origin): origin is string => Boolean(origin))
    .map((origin) => `https://${origin}`);

  const allowedOrigins = [...env.FRONTEND_URL.split(','), ...vercelOrigins]
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use(
    createRateLimit({
      windowMs: 15 * 60 * 1000,
      max: env.NODE_ENV === 'test' ? 1000 : 300,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.use(httpLogger);
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request).rawBody = buf;
      },
    }),
  );

  app.use('/api/health', healthRouter);
  app.use('/api/cron', cronRouter);
  app.use('/api/public', publicRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/profiles', profileRouter);
  app.use('/api/properties', propertyRouter);
  app.use('/api/documents', documentRouter);
  app.use('/api/tax', taxRouter);
  app.use('/api/assessments', assessmentRouter);
  app.use('/api/payments', paymentRouter);
  app.use('/api/receipts', receiptRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/notification-preferences', preferenceRouter);
  app.use('/api/admin', adminRouter);

  if (env.ENABLE_SWAGGER) {
    const docsGuard = env.NODE_ENV === 'production' ? [authenticateUser, requireAdmin] : [];
    let swaggerPromise: Promise<{
      serve: express.RequestHandler[];
      setup: express.RequestHandler;
      spec: unknown;
    }> | null = null;

    const loadSwagger = () => {
      if (!swaggerPromise) {
        swaggerPromise = Promise.all([
          import('swagger-ui-express'),
          import('./config/swagger.js'),
        ]).then(([swaggerMod, specMod]) => ({
          serve: swaggerMod.default.serve,
          setup: swaggerMod.default.setup(specMod.openApiSpec),
          spec: specMod.openApiSpec,
        }));
      }
      return swaggerPromise;
    };

    app.get('/api/docs.json', ...docsGuard, async (_req, res, next) => {
      try {
        const loaded = await loadSwagger();
        res.status(200).json(loaded.spec);
      } catch (err) {
        next(err);
      }
    });
    app.use('/api/docs', ...docsGuard, async (req, res, next) => {
      try {
        const loaded = await loadSwagger();
        const runChain = [...loaded.serve, loaded.setup];
        let idx = 0;
        const dispatch = (err?: unknown) => {
          if (err) {
            next(err);
            return;
          }
          const handler = runChain[idx++];
          if (!handler) {
            next();
            return;
          }
          handler(req, res, dispatch);
        };
        dispatch();
      } catch (err) {
        next(err);
      }
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
