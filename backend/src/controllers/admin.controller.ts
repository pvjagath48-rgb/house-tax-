import type { Request, Response } from 'express';
import { analyticsService } from '../services/analytics.service.js';
import { propertyService } from '../services/property.service.js';
import type { PropertyType, VerificationStatus } from '../types/domain.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const adminController = {
  async listProperties(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await propertyService.adminListProperties({
      page,
      limit,
      search: req.query.search ? String(req.query.search) : undefined,
      wardId: req.query.wardId ? String(req.query.wardId) : undefined,
      propertyType: req.query.propertyType as PropertyType | undefined,
      verificationStatus: req.query.verificationStatus as VerificationStatus | undefined,
    });
    sendSuccess(res, {
      message: 'Administrative property list retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async getProperty(req: Request, res: Response): Promise<void> {
    const data = await propertyService.adminGetProperty(String(req.params.id));
    sendSuccess(res, {
      message: 'Property verification record retrieved',
      data,
    });
  },

  async approveProperty(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const property = await propertyService.adminApproveProperty(
      req.user,
      String(req.params.id),
      req.ip,
    );
    sendSuccess(res, {
      message: 'Property verified and approved',
      data: { property },
    });
  },

  async rejectProperty(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const property = await propertyService.adminRejectProperty(
      req.user,
      String(req.params.id),
      req.body.reason,
      req.ip,
    );
    sendSuccess(res, {
      message: 'Property verification rejected',
      data: { property },
    });
  },

  async listCitizens(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const search = req.query.search ? String(req.query.search) : undefined;
    const wardId = req.query.wardId ? String(req.query.wardId) : undefined;
    const isActiveRaw = req.query.isActive ? String(req.query.isActive) : undefined;
    const isActive = isActiveRaw === 'true' ? true : isActiveRaw === 'false' ? false : undefined;
    const result = await propertyService.adminListCitizens({
      page,
      limit,
      search,
      wardId,
      isActive,
    });
    sendSuccess(res, {
      message: 'Registered citizens retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async getCitizen(req: Request, res: Response): Promise<void> {
    const result = await propertyService.adminGetCitizen(String(req.params.id));
    sendSuccess(res, {
      message: 'Citizen detail retrieved',
      data: result,
    });
  },

  async dashboardOverview(req: Request, res: Response): Promise<void> {
    const from = req.query.from ? String(req.query.from) : undefined;
    const to = req.query.to ? String(req.query.to) : undefined;
    const data = await analyticsService.getOverview({ from, to });
    sendSuccess(res, {
      message: 'Dashboard overview metrics retrieved',
      data,
    });
  },

  async dashboardCollections(req: Request, res: Response): Promise<void> {
    const from = req.query.from ? String(req.query.from) : undefined;
    const to = req.query.to ? String(req.query.to) : undefined;
    const trends = await analyticsService.getMonthlyCollections({ from, to });
    sendSuccess(res, {
      message: 'Monthly collection trends retrieved',
      data: trends,
    });
  },

  async dashboardProperties(req: Request, res: Response): Promise<void> {
    const from = req.query.from ? String(req.query.from) : undefined;
    const to = req.query.to ? String(req.query.to) : undefined;
    const data = await analyticsService.getPropertyDistribution({ from, to });
    sendSuccess(res, {
      message: 'Property distribution metrics retrieved',
      data,
    });
  },

  async dashboardWards(req: Request, res: Response): Promise<void> {
    const from = req.query.from ? String(req.query.from) : undefined;
    const to = req.query.to ? String(req.query.to) : undefined;
    const data = await analyticsService.getWardBreakdown({ from, to });
    sendSuccess(res, {
      message: 'Ward-wise analytics retrieved',
      data,
    });
  },

  async dashboardRecentActivity(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await analyticsService.getRecentActivity({
      page,
      limit,
      action: req.query.action ? String(req.query.action) : undefined,
      actorId: req.query.actorId ? String(req.query.actorId) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      from: req.query.from ? String(req.query.from) : undefined,
      to: req.query.to ? String(req.query.to) : undefined,
    });
    sendSuccess(res, {
      message: 'Recent administrative activity retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },
};
