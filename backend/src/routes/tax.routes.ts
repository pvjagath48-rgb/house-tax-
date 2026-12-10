import { Router } from 'express';
import { taxController } from '../controllers/tax.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { paginationQuerySchema, uuidParamSchema } from '../validators/common.validator.js';

const taxRouter = Router();
taxRouter.use(authenticateUser);
taxRouter.get('/rules', asyncHandler(taxController.listPublicRules));

const assessmentRouter = Router();
assessmentRouter.use(authenticateUser);
assessmentRouter.get(
  '/',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(taxController.listCitizenAssessments),
);
assessmentRouter.get(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(taxController.getCitizenAssessment),
);

export { assessmentRouter, taxRouter };
