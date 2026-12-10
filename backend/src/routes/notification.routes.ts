import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { uuidParamSchema } from '../validators/common.validator.js';
import { listNotificationsQuerySchema } from '../validators/communication.validator.js';

const notificationRouter = Router();

notificationRouter.use(authenticateUser);

notificationRouter.get(
  '/',
  validateRequest({ query: listNotificationsQuerySchema }),
  asyncHandler(notificationController.list),
);

notificationRouter.get('/unread-count', asyncHandler(notificationController.unreadCount));

notificationRouter.patch('/read-all', asyncHandler(notificationController.markAllRead));

notificationRouter.patch(
  '/:id/read',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(notificationController.markRead),
);

export { notificationRouter };
