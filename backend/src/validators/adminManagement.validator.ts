import { z } from 'zod';

export const toggleCitizenStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const createWardSchema = z
  .object({
    code: z.string().trim().min(2).max(24).toUpperCase(),
    name: z.string().trim().min(2).max(120),
    zone: z.string().trim().min(2).max(80),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateWardSchema = createWardSchema.partial().strict();

export const adminPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: z
    .enum([
      'created',
      'pending',
      'pending_verification',
      'authorized',
      'verified',
      'failed',
      'rejected',
      'refunded',
      'partially_refunded',
    ])
    .optional(),
  provider: z.enum(['razorpay', 'simulated']).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const adminDefaultersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  wardId: z.string().uuid().optional(),
  financialYear: z.string().trim().max(20).optional(),
  minOutstanding: z.coerce.number().min(0).optional(),
  minOverdueDays: z.coerce.number().int().min(0).optional(),
});

export const reportCategoryEnum = z.enum([
  'property_registration',
  'citizen',
  'property_verification',
  'tax_assessment',
  'payment_collection',
  'outstanding_dues',
  'ward_wise',
  'monthly_collection',
  'financial_year',
]);

export const adminReportsQuerySchema = z.object({
  category: reportCategoryEnum.default('tax_assessment'),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  wardId: z.string().uuid().optional(),
  financialYear: z.string().trim().max(20).optional(),
  search: z.string().trim().max(120).optional(),
  format: z.enum(['json', 'csv', 'pdf']).default('json'),
});

export const sendAdminNotificationSchema = z
  .object({
    targetScope: z.enum(['user', 'ward', 'all_citizens']),
    userId: z.string().uuid().optional(),
    wardId: z.string().uuid().optional(),
    type: z.enum(['system_announcement', 'property_notice', 'payment_reminder']),
    title: z.string().trim().min(3).max(140),
    message: z.string().trim().min(5).max(800),
  })
  .strict();

export const updateSettingsSchema = z
  .object({
    platformName: z.string().trim().min(2).max(80).optional(),
    supportEmail: z.string().trim().email().optional().or(z.literal('')),
    activeFinancialYear: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{4}$/)
      .optional(),
    defaultDueDays: z.coerce.number().int().min(1).max(365).optional(),
    remindersEnabled: z.boolean().optional(),
    simulatedPaymentsBanner: z.boolean().optional(),
  })
  .strict();

export const updateUserRoleSchema = z
  .object({
    role: z.enum(['citizen', 'admin', 'super_admin']),
  })
  .strict();

export const adminCitizensQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  wardId: z.string().uuid().optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

export const adminSystemNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  type: z.string().trim().max(64).optional(),
});

export const adminActivityLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  action: z.string().trim().max(100).optional(),
  actorId: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
});
