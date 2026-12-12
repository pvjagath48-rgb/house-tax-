import { Router } from 'express';
import { profileController } from '../controllers/profile.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { documentUploadMiddleware } from '../utils/upload.js';
import { profileNotificationsQuerySchema, updateProfileSchema } from '../validators/profile.validator.js';

const profileRouter = Router();

profileRouter.use(authenticateUser);

profileRouter.get('/me', asyncHandler(profileController.getMe));

profileRouter.patch(
  '/me',
  validateRequest({ body: updateProfileSchema }),
  asyncHandler(profileController.updateMe),
);

profileRouter.post(
  '/me/avatar',
  documentUploadMiddleware.single('file'),
  asyncHandler(profileController.uploadAvatar),
);

profileRouter.get(
  '/me/notifications',
  validateRequest({ query: profileNotificationsQuerySchema }),
  asyncHandler(profileController.listMyNotifications),
);

export { profileRouter };
