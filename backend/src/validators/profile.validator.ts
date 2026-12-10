import { z } from 'zod';

const phoneRegex = /^\+?[0-9\s-]{7,18}$/;

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().regex(phoneRegex, 'Invalid phone number format').nullable().optional(),
    address: z.string().trim().min(5).max(300).nullable().optional(),
    wardId: z.string().uuid('Invalid ward ID').nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one permitted profile field must be provided',
  });
