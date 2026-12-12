import { Router } from 'express';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { asyncHandler } from '../middleware/validate.js';
import { analyticsRepository } from '../repositories/analytics.repository.js';
import { analyticsService } from '../services/analytics.service.js';
import { sendSuccess } from '../utils/response.js';

const publicRouter = Router();

const DEFAULT_WARDS = [
  { code: 'WARD-01', name: 'Central Civic Enclave', zone: 'Central', is_active: true },
  { code: 'WARD-02', name: 'Northridge Boulevard', zone: 'North', is_active: true },
  { code: 'WARD-03', name: 'Emerald Park District', zone: 'East', is_active: true },
  { code: 'WARD-04', name: 'South Crest Gardens', zone: 'South', is_active: true },
] as const;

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
    let wards = await analyticsRepository.listWards(adminClient);

    // Hosted projects may have migrations applied without the optional dev
    // seed. Registration requires a real ward UUID, so provision the standard
    // directory on the first public lookup instead of rendering an unusable
    // empty select.
    if (!wards.some((ward) => ward.is_active)) {
      const { error } = await adminClient.from('wards').upsert(DEFAULT_WARDS, {
        onConflict: 'code',
        ignoreDuplicates: true,
      });
      if (error) throw error;
      wards = await analyticsRepository.listWards(adminClient);
    }

    sendSuccess(res, {
      message: 'Municipal wards retrieved',
      data: wards.filter((w) => w.is_active),
    });
  }),
);

export { publicRouter };
