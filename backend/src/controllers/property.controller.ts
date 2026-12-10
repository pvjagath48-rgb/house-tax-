import type { Request, Response } from 'express';
import { propertyService } from '../services/property.service.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const propertyController = {
  async create(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const created = await propertyService.registerProperty(
      req.supabaseUserClient,
      req.user,
      req.body,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: 'Property registered successfully and queued for verification',
      data: { property: created },
    });
  },

  async listOwn(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await propertyService.listCitizenProperties(req.supabaseUserClient, req.user, {
      page,
      limit,
    });
    sendSuccess(res, {
      message: 'Properties retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async getById(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const property = await propertyService.getPropertyDetails(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );
    sendSuccess(res, {
      message: 'Property retrieved',
      data: { property },
    });
  },

  async update(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const updated = await propertyService.updateCitizenProperty(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, {
      message: 'Property updated successfully',
      data: { property: updated },
    });
  },

  async remove(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const result = await propertyService.archiveCitizenProperty(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );
    sendSuccess(res, {
      message: result.preservedFinancialHistory
        ? 'Property archived while preserving financial assessment history'
        : 'Property archived successfully',
      data: result,
    });
  },

  async listDocuments(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const documents = await propertyService.listPropertyDocuments(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );
    sendSuccess(res, {
      message: 'Property documents retrieved',
      data: documents,
    });
  },
};
