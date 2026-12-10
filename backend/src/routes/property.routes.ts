import { Router } from 'express';
import { documentController } from '../controllers/document.controller.js';
import { propertyController } from '../controllers/property.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { documentUploadMiddleware } from '../utils/upload.js';
import { paginationQuerySchema, uuidParamSchema } from '../validators/common.validator.js';
import {
  createPropertySchema,
  updatePropertySchema,
  uploadDocumentBodySchema,
} from '../validators/property.validator.js';

const propertyRouter = Router();

propertyRouter.use(authenticateUser);

propertyRouter.post(
  '/',
  validateRequest({ body: createPropertySchema }),
  asyncHandler(propertyController.create),
);

propertyRouter.get(
  '/',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(propertyController.listOwn),
);

propertyRouter.get(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(propertyController.getById),
);

propertyRouter.patch(
  '/:id',
  validateRequest({ params: uuidParamSchema, body: updatePropertySchema }),
  asyncHandler(propertyController.update),
);

propertyRouter.delete(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(propertyController.remove),
);

propertyRouter.get(
  '/:id/documents',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(propertyController.listDocuments),
);

propertyRouter.post(
  '/:id/documents',
  validateRequest({ params: uuidParamSchema }),
  documentUploadMiddleware.single('file'),
  validateRequest({ body: uploadDocumentBodySchema }),
  asyncHandler(documentController.upload),
);

export { propertyRouter };
