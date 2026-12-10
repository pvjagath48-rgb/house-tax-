import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { updatePreferencesSchema } from '../validators/communication.validator.js';

const preferenceRouter = Router();

preferenceRouter.use(authenticateUser);

preferenceRouter.get('/', asyncHandler(notificationController.getPreferences));

preferenceRouter.patch(
  '/',
  validateRequest({ body: updatePreferencesSchema }),
  asyncHandler(notificationController.updatePreferences),
);

export { preferenceRouter };
