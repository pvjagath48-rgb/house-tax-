import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-vercel-oidc-token"]',
      'req.headers["x-vercel-protection-bypass"]',
      'req.headers["x-vercel-proxy-signature"]',
      'res.headers["set-cookie"]',
      'req.body.password',
      'req.body.confirmPassword',
      'req.body.refreshToken',
      'req.body.token',
      'req.body.gatewaySignature',
    ],
    remove: true,
  },
});

export const httpLogger = pinoHttp({
  logger,
  autoLogging: env.NODE_ENV !== 'test',
});
