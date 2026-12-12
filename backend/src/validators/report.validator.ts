import { z } from 'zod';

export const canonicalReportTypeEnum = z.enum([
  'property_register',
  'property_registration',
  'citizen_register',
  'citizen',
  'property_verification',
  'tax_assessment',
  'payment_collection',
  'refund_report',
  'outstanding_dues',
  'defaulters',
  'ward_wise_collection',
  'ward_wise',
  'monthly_collection',
  'yearly_financial',
  'financial_year',
  'property_distribution',
  'payment_reconciliation',
]);

export const reportFilterPayloadSchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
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
  verificationStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
  search: z.string().trim().max(120).optional(),
  timezone: z.string().trim().max(64).optional(),
});

export const generateReportJobSchema = z
  .object({
    reportType: canonicalReportTypeEnum,
    outputFormat: z.enum(['csv', 'xlsx', 'pdf', 'json']).default('pdf'),
    filters: reportFilterPayloadSchema.default({}),
    async: z.boolean().optional(),
  })
  .strict();

export const listReportJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  category: canonicalReportTypeEnum.optional(),
  reportType: canonicalReportTypeEnum.optional(),
  status: z.enum(['queued', 'processing', 'completed', 'failed']).optional(),
  format: z.enum(['json', 'csv', 'xlsx', 'pdf']).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  financialYear: z.string().trim().max(20).optional(),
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
  verificationStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
  search: z.string().trim().max(120).optional(),
  timezone: z.string().trim().max(64).optional(),
});

export const downloadReportQuerySchema = z.object({
  mode: z.enum(['stream', 'signed-url']).default('stream'),
});
