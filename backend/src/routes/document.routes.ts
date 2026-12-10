import { Router } from 'express';
import { documentController } from '../controllers/document.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { uuidParamSchema } from '../validators/common.validator.js';

const documentRouter = Router();

documentRouter.use(authenticateUser);

documentRouter.get(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(documentController.getSignedUrl),
);

documentRouter.delete(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(documentController.remove),
);

export { documentRouter };
