import { z } from 'zod';

const dateStrSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .optional();

export const analyticsFilterQuerySchema = z.object({
  from: dateStrSchema,
  to: dateStrSchema,
  financialYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'Financial year must be YYYY-YYYY')
    .optional(),
  month: z.string().trim().max(10).optional(),
  quarter: z.enum(['Q1', 'Q2', 'Q3', 'Q4']).optional(),
  wardId: z.string().uuid().optional(),
  propertyType: z
    .enum(['residential', 'commercial', 'industrial', 'mixed_use', 'vacant_land'])
    .optional(),
  assessmentStatus: z
    .enum(['unpaid', 'partially_paid', 'paid', 'overdue', 'cancelled'])
    .optional(),
  paymentStatus: z
    .enum(['created', 'pending', 'authorized', 'verified', 'failed', 'refunded', 'partially_refunded'])
    .optional(),
  timezone: z.string().trim().max(64).optional(),
});

export const analyticsCollectionsQuerySchema = analyticsFilterQuerySchema.extend({
  granularity: z.enum(['daily', 'monthly', 'yearly']).default('monthly'),
});
