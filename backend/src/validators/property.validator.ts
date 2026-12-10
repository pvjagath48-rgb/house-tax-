import { z } from 'zod';

export const propertyTypeEnum = z.enum([
  'residential',
  'commercial',
  'industrial',
  'mixed_use',
  'vacant_land',
]);

export const usageCategoryEnum = z.enum(['self_occupied', 'rented', 'commercial', 'institutional']);

export const verificationStatusEnum = z.enum(['pending', 'approved', 'rejected']);

export const createPropertySchema = z
  .object({
    propertyName: z.string().trim().min(2).max(120).optional(),
    wardId: z.string().uuid('Valid wardId is required'),
    addressLine: z.string().trim().min(5).max(250),
    city: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().min(4).max(16),
    propertyType: propertyTypeEnum,
    usageCategory: usageCategoryEnum,
    builtUpAreaSqft: z.coerce.number().min(0).max(10_000_000),
    landAreaSqft: z.coerce.number().min(0).max(50_000_000),
    constructionYear: z.coerce.number().int().min(1800).max(2100),
    floors: z.coerce.number().int().min(1).max(200).default(1),
  })
  .strict();

export const updatePropertySchema = z
  .object({
    propertyName: z.string().trim().min(2).max(120).nullable().optional(),
    wardId: z.string().uuid().optional(),
    addressLine: z.string().trim().min(5).max(250).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    postalCode: z.string().trim().min(4).max(16).optional(),
    propertyType: propertyTypeEnum.optional(),
    usageCategory: usageCategoryEnum.optional(),
    builtUpAreaSqft: z.coerce.number().min(0).max(10_000_000).optional(),
    landAreaSqft: z.coerce.number().min(0).max(50_000_000).optional(),
    constructionYear: z.coerce.number().int().min(1800).max(2100).optional(),
    floors: z.coerce.number().int().min(1).max(200).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one property field must be provided for update',
  });

export const adminPropertiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  wardId: z.string().uuid().optional(),
  propertyType: propertyTypeEnum.optional(),
  verificationStatus: verificationStatusEnum.optional(),
});

export const rejectPropertySchema = z
  .object({
    reason: z.string().trim().min(10, 'Rejection reason must be at least 10 characters').max(500),
  })
  .strict();

export const uploadDocumentBodySchema = z
  .object({
    documentType: z
      .enum(['ownership_deed', 'tax_history', 'building_plan', 'identity_proof', 'other'])
      .default('ownership_deed'),
  })
  .strict();
