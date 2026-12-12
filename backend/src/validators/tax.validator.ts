import { z } from 'zod';
import { propertyTypeEnum, usageCategoryEnum } from './property.validator.js';

export const calculationMethodEnum = z.enum(['area_rate', 'fixed_flat', 'hybrid']);

export const createTaxRuleSchema = z
  .object({
    ruleName: z.string().trim().min(3).max(120),
    wardId: z.string().uuid().nullable().optional(),
    propertyType: propertyTypeEnum,
    usageCategory: usageCategoryEnum,
    calculationMethod: calculationMethodEnum,
    baseRatePerSqft: z.coerce.number().min(0).max(100_000).default(0),
    landRatePerSqft: z.coerce.number().min(0).max(100_000).default(0),
    fixedCharge: z.coerce.number().min(0).max(10_000_000).default(0),
    rebatePercent: z.coerce.number().min(0).max(100).default(0),
    penaltyPercent: z.coerce.number().min(0).max(100).default(0),
    effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
    effectiveTo: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
      .nullable()
      .optional(),
    dueDateDays: z.coerce.number().int().min(1).max(365).default(90),
  })
  .strict();

export const updateTaxRuleSchema = createTaxRuleSchema.partial().strict();

export const generateAssessmentSchema = z
  .object({
    propertyId: z.string().uuid('Valid propertyId is required'),
    financialYear: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{4}$/, 'Financial year must match YYYY-YYYY (e.g., 2026-2027)'),
    taxRuleId: z.string().uuid().optional(),
    applyRebate: z.boolean().default(false),
    applyPenalty: z.boolean().default(false),
    authorizeDuplicate: z.boolean().default(false),
  })
  .strict();

export const adminAssessmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(['unpaid', 'partially_paid', 'paid', 'overdue', 'cancelled']).optional(),
  financialYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'Financial year must match YYYY-YYYY')
    .optional(),
});
