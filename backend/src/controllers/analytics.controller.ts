import type { Request, Response } from 'express';
import { analyticsService } from '../services/analytics.service.js';
import type { AnalyticsFilterInput } from '../utils/dateRange.js';
import { sendSuccess } from '../utils/response.js';

function extractAnalyticsFilters(req: Request): AnalyticsFilterInput {
  return {
    from: req.query.from ? String(req.query.from) : undefined,
    to: req.query.to ? String(req.query.to) : undefined,
    financialYear: req.query.financialYear ? String(req.query.financialYear) : undefined,
    month: req.query.month ? String(req.query.month) : undefined,
    quarter: req.query.quarter ? (String(req.query.quarter) as 'Q1' | 'Q2' | 'Q3' | 'Q4') : undefined,
    wardId: req.query.wardId ? String(req.query.wardId) : undefined,
    propertyType: req.query.propertyType ? String(req.query.propertyType) : undefined,
    assessmentStatus: req.query.assessmentStatus ? String(req.query.assessmentStatus) : undefined,
    paymentStatus: req.query.paymentStatus ? String(req.query.paymentStatus) : undefined,
    timezone: req.query.timezone ? String(req.query.timezone) : undefined,
  };
}

export const analyticsController = {
  async bundle(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const granularity = req.query.granularity
      ? (String(req.query.granularity) as 'daily' | 'monthly' | 'yearly')
      : 'monthly';
    const data = await analyticsService.getAnalyticsBundle({ ...filters, granularity });
    sendSuccess(res, {
      message: 'Advanced analytics bundle retrieved',
      data,
    });
  },

  async overview(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const data = await analyticsService.getAdvancedOverview(filters);
    sendSuccess(res, {
      message: 'Advanced analytics overview retrieved',
      data,
    });
  },

  async collections(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const granularity = req.query.granularity
      ? (String(req.query.granularity) as 'daily' | 'monthly' | 'yearly')
      : 'monthly';
    const data = await analyticsService.getAdvancedCollections({ ...filters, granularity });
    sendSuccess(res, {
      message: 'Collection trend analytics retrieved',
      data,
    });
  },

  async wards(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const data = await analyticsService.getAdvancedWards(filters);
    sendSuccess(res, {
      message: 'Ward-wise analytics retrieved',
      data,
    });
  },

  async properties(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const data = await analyticsService.getAdvancedProperties(filters);
    sendSuccess(res, {
      message: 'Property distribution analytics retrieved',
      data,
    });
  },

  async payments(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const data = await analyticsService.getAdvancedPayments(filters);
    sendSuccess(res, {
      message: 'Payment status analytics retrieved',
      data,
    });
  },

  async assessments(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const data = await analyticsService.getAdvancedAssessments(filters);
    sendSuccess(res, {
      message: 'Tax assessment analytics retrieved',
      data,
    });
  },

  async outstanding(req: Request, res: Response): Promise<void> {
    const filters = extractAnalyticsFilters(req);
    const data = await analyticsService.getAdvancedOutstanding(filters);
    sendSuccess(res, {
      message: 'Outstanding dues & ageing analytics retrieved',
      data,
    });
  },
};
