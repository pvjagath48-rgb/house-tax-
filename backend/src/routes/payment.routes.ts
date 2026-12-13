import { Router } from 'express';
import { paymentController } from '../controllers/payment.controller.js';
import { authenticateUser } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import { paginationQuerySchema, uuidParamSchema } from '../validators/common.validator.js';
import { createOrderSchema, submitUpiPaymentSchema, verifyPaymentSchema } from '../validators/payment.validator.js';

const paymentRouter = Router();

// Server-to-server Razorpay webhook (authenticated strictly via HMAC X-Razorpay-Signature)
paymentRouter.post('/webhook', asyncHandler(paymentController.webhook));

paymentRouter.use(authenticateUser);

paymentRouter.get('/config', paymentController.getConfig);

paymentRouter.post(
  '/upi/submit',
  validateRequest({ body: submitUpiPaymentSchema }),
  asyncHandler(paymentController.submitUpi),
);

paymentRouter.post(
  '/create-order',
  validateRequest({ body: createOrderSchema }),
  asyncHandler(paymentController.createOrder),
);

paymentRouter.post(
  '/verify',
  validateRequest({ body: verifyPaymentSchema }),
  asyncHandler(paymentController.verify),
);

paymentRouter.get(
  '/',
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(paymentController.list),
);

paymentRouter.get(
  '/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(paymentController.getById),
);

paymentRouter.get(
  '/:id/receipt',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(paymentController.getReceipt),
);

export { paymentRouter };
