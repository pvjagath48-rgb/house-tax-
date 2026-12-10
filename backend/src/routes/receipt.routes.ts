import { Router } from 'express';
import { receiptController } from '../controllers/receipt.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { paginationQuerySchema, uuidParamSchema } from '../validators/common.validator.js';

const receiptRouter = Router();

receiptRouter.use(authenticateUser);

receiptRouter.get(
  '/',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(receiptController.list),
);

receiptRouter.get(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(receiptController.getById),
);

receiptRouter.get(
  '/:id/download',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(receiptController.download),
);

export { receiptRouter };
