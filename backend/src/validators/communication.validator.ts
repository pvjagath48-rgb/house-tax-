import { z } from 'zod';

export const notificationCategoryEnum = z.enum([
  'account',
  'property',
  'assessment',
  'payment',
  'reminder',
  'system',
]);

export const deliveryStatusEnum = z.enum([
  'queued',
  'sent',
  'failed',
  'retrying',
  'permanently_failed',
]);

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  category: notificationCategoryEnum.optional(),
  unreadOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

export const updatePreferencesSchema = z
  .object({
    email_property_updates: z.boolean().optional(),
    email_assessment_updates: z.boolean().optional(),
    email_payment_updates: z.boolean().optional(),
    email_tax_reminders: z.boolean().optional(),
    email_announcements: z.boolean().optional(),
    in_app_enabled: z.boolean().optional(),
  })
  .strict();

export const adminCommunicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  category: notificationCategoryEnum.optional(),
  status: deliveryStatusEnum.optional(),
  search: z.string().trim().max(120).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const sendAnnouncementSchema = z
  .object({
    targetScope: z.enum(['user', 'ward', 'all_citizens']),
    userId: z.string().uuid().optional(),
    wardId: z.string().uuid().optional(),
    type: z.enum(['system_announcement', 'property_notice', 'payment_reminder']),
    title: z.string().trim().min(3).max(140),
    message: z.string().trim().min(5).max(800),
    confirmLargeAudience: z.boolean().default(false),
  })
  .strict();
