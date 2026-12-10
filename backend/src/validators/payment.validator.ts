import { z } from 'zod';

export const createOrderSchema = z
  .object({
    assessmentId: z.string().uuid('Valid assessmentId is required'),
    mode: z.enum(['razorpay', 'simulated']).default('razorpay'),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .strict();

export const verifyPaymentSchema = z
  .object({
    paymentId: z.string().uuid('Valid paymentId is required'),
    gatewayOrderId: z.string().trim().min(3),
    gatewayPaymentId: z.string().trim().min(3),
    gatewaySignature: z.string().trim().min(6),
    paymentMethod: z.string().trim().max(50).optional(),
  })
  .strict();

export const dashboardFilterSchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
