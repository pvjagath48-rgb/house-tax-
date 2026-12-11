import { Router } from 'express';
import { env } from '../config/env.js';
import { authController } from '../controllers/auth.controller.js';
import { authenticateUser, optionalAuthentication } from '../middleware/auth.js';
import { createRateLimit } from '../middleware/security.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.validator.js';

const authLimiter = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
    code: 'RATE_LIMIT_EXCEEDED',
    errors: [],
  },
});

const authRouter = Router();

authRouter.post(
  '/register',
  authLimiter,
  validateRequest({ body: registerSchema }),
  asyncHandler(authController.register),
);

authRouter.post(
  '/login',
  authLimiter,
  validateRequest({ body: loginSchema }),
  asyncHandler(authController.login),
);

authRouter.post('/logout', authenticateUser, asyncHandler(authController.logout));

authRouter.post(
  '/refresh',
  authLimiter,
  validateRequest({ body: refreshSchema }),
  asyncHandler(authController.refresh),
);

authRouter.post(
  '/forgot-password',
  authLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  asyncHandler(authController.forgotPassword),
);

authRouter.post(
  '/reset-password',
  authLimiter,
  optionalAuthentication,
  validateRequest({ body: resetPasswordSchema }),
  asyncHandler(authController.resetPassword),
);

authRouter.get('/me', authenticateUser, asyncHandler(authController.me));

export { authRouter };
