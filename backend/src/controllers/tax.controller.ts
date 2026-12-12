import type { Request, Response } from 'express';
import { taxService } from '../services/tax.service.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const taxController = {
  async listPublicRules(req: Request, res: Response): Promise<void> {
    if (!req.supabaseUserClient) throw new UnauthorizedError('Authentication required');
    const rules = await taxService.listPublicActiveRules(req.supabaseUserClient);
    sendSuccess(res, {
      message: 'Active tax rules retrieved',
      data: rules,
    });
  },

  async adminListRules(_req: Request, res: Response): Promise<void> {
    const rules = await taxService.adminListRules();
    sendSuccess(res, {
      message: 'All tax rules retrieved',
      data: rules,
    });
  },

  async adminCreateRule(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const created = await taxService.adminCreateRule(req.user, req.body, req.ip);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Tax rule created successfully',
      data: { rule: created },
    });
  },

  async adminUpdateRule(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const updated = await taxService.adminUpdateRule(
      req.user,
      String(req.params.id),
      req.body,
      req.ip,
    );
    sendSuccess(res, {
      message: 'Tax rule updated and version incremented',
      data: { rule: updated },
    });
  },

  async adminDeactivateRule(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const updated = await taxService.adminDeactivateRule(req.user, String(req.params.id), req.ip);
    sendSuccess(res, {
      message: 'Tax rule deactivated',
      data: { rule: updated },
    });
  },

  async adminActivateRule(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const updated = await taxService.adminActivateRule(req.user, String(req.params.id), req.ip);
    sendSuccess(res, {
      message: 'Tax rule activated',
      data: { rule: updated },
    });
  },

  async adminPreviewAssessment(req: Request, res: Response): Promise<void> {
    const preview = await taxService.adminPreviewAssessment(req.body);
    sendSuccess(res, {
      message: 'Assessment calculation preview generated',
      data: preview,
    });
  },

  async adminGenerateAssessment(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const result = await taxService.adminGenerateAssessment(req.user, req.body, req.ip);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Tax assessment generated successfully',
      data: result,
    });
  },

  async listCitizenAssessments(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await taxService.listCitizenAssessments(req.supabaseUserClient, req.user, {
      page,
      limit,
    });
    sendSuccess(res, {
      message: 'Tax assessments retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async getCitizenAssessment(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const result = await taxService.getAssessmentDetails(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );
    sendSuccess(res, {
      message: 'Tax assessment retrieved',
      data: result,
    });
  },

  async adminListAssessments(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const search = req.query.search ? String(req.query.search) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const financialYear = req.query.financialYear ? String(req.query.financialYear) : undefined;
    const result = await taxService.adminListAssessments({
      page,
      limit,
      search,
      status,
      financialYear,
    });
    sendSuccess(res, {
      message: 'Tax assessments retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async adminGetAssessment(req: Request, res: Response): Promise<void> {
    const result = await taxService.adminGetAssessment(String(req.params.id));
    sendSuccess(res, {
      message: 'Tax assessment retrieved',
      data: result,
    });
  },
};
