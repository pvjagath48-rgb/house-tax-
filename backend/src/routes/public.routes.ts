import { Router } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdminClient, isCustomSupabaseGateway } from '../config/supabase.js';
import { asyncHandler } from '../middleware/validate.js';
import { analyticsRepository } from '../repositories/analytics.repository.js';
import { analyticsService } from '../services/analytics.service.js';
import type { WardRecord } from '../types/domain.js';
import { TtlCoalescedCache } from '../utils/cache.js';
import { sendSuccess } from '../utils/response.js';

const publicRouter = Router();

const publicWardsCache = new TtlCoalescedCache<WardRecord[]>(
  60_000,
  1,
  () => env.NODE_ENV === 'test' || isCustomSupabaseGateway(),
);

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
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    sendSuccess(res, {
      message: 'Platform statistics retrieved',
      data: stats,
    });
  }),
);

publicRouter.get(
  '/wards',
  asyncHandler(async (_req, res) => {
    const activeWards = await publicWardsCache.getOrLoad('public-wards', async () => {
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

      return wards.filter((w) => w.is_active);
    });

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    sendSuccess(res, {
      message: 'Municipal wards retrieved',
      data: activeWards,
    });
  }),
);

export { publicRouter };
