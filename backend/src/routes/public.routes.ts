import { Router } from 'express';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { asyncHandler } from '../middleware/validate.js';
import { analyticsRepository } from '../repositories/analytics.repository.js';
import { analyticsService } from '../services/analytics.service.js';
import { sendSuccess } from '../utils/response.js';

const publicRouter = Router();

publicRouter.get(
  '/statistics',
  asyncHandler(async (_req, res) => {
    const stats = await analyticsService.getPublicStatistics();
    sendSuccess(res, {
      message: 'Platform statistics retrieved',
      data: stats,
    });
  }),
);

publicRouter.get(
  '/wards',
  asyncHandler(async (_req, res) => {
    const adminClient = getSupabaseAdminClient();
    const wards = await analyticsRepository.listWards(adminClient);
    sendSuccess(res, {
      message: 'Municipal wards retrieved',
      data: wards.filter((w) => w.is_active),
    });
  }),
);

export { publicRouter };
