import type { Request, Response } from 'express';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { reportService, type AnyReportType } from '../services/report.service.js';
import type { ReportJobStatus, ReportOutputFormat } from '../types/domain.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const reportController = {
  getCatalog(_req: Request, res: Response): void {
    sendSuccess(res, {
      message: 'Report catalog retrieved',
      data: reportService.getCatalog(),
    });
  },

  async listOrGeneratePreview(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');

    // If `category` is passed (direct preview/download mode, backward compatible with Phase 8)
    if (req.query.category) {
      const category = String(req.query.category) as AnyReportType;
      const format = (req.query.format ? String(req.query.format) : 'json') as ReportOutputFormat;

      const payload = await reportService.buildReportPayload(category, {
        from: req.query.from ? String(req.query.from) : undefined,
        to: req.query.to ? String(req.query.to) : undefined,
        financialYear: req.query.financialYear ? String(req.query.financialYear) : undefined,
        month: req.query.month ? String(req.query.month) : undefined,
        quarter: req.query.quarter ? (String(req.query.quarter) as 'Q1' | 'Q2' | 'Q3' | 'Q4') : undefined,
        wardId: req.query.wardId ? String(req.query.wardId) : undefined,
        propertyType: req.query.propertyType ? String(req.query.propertyType) : undefined,
        assessmentStatus: req.query.assessmentStatus ? String(req.query.assessmentStatus) : undefined,
        paymentStatus: req.query.paymentStatus ? String(req.query.paymentStatus) : undefined,
        verificationStatus: req.query.verificationStatus
          ? String(req.query.verificationStatus)
          : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
        timezone: req.query.timezone ? String(req.query.timezone) : undefined,
      });

      if (format === 'csv' || format === 'xlsx' || format === 'pdf') {
        const rendered = await reportService.renderFormattedOutput(payload, format);
        await auditRepository.record(getSupabaseAdminClient(), {
          actorId: req.user.id,
          action: 'report.direct_export',
          entityType: 'report',
          entityId: payload.reportType,
          details: { format, recordCount: payload.rows.length },
          ipAddress: req.ip,
        });
        res.setHeader('Content-Type', rendered.mimeType);
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="NIVARA-${payload.reportType}.${rendered.extension}"`,
        );
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(rendered.buffer);
        return;
      }

      sendSuccess(res, {
        message: 'Report generated',
        data: payload.rows,
        meta: {
          category,
          reportType: payload.reportType,
          title: payload.title,
          description: payload.description,
          generatedAt: payload.generatedAt,
          timezone: payload.timezone,
          appliedFilters: payload.appliedFilters,
          summaryMetrics: payload.summaryMetrics,
          columns: payload.columns,
          count: payload.rows.length,
        },
      });
      return;
    }

    // Otherwise return paginated report job history + catalog
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await reportService.listReportJobs({
      page,
      limit,
      reportType: req.query.reportType ? (String(req.query.reportType) as AnyReportType) : undefined,
      status: req.query.status ? (String(req.query.status) as ReportJobStatus) : undefined,
      format: req.query.format ? (String(req.query.format) as ReportOutputFormat) : undefined,
    });

    sendSuccess(res, {
      message: 'Report jobs retrieved',
      data: result.items,
      meta: {
        page,
        limit,
        total: result.total,
        catalog: reportService.getCatalog(),
      },
    });
  },

  async generateJob(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const result = await reportService.createReportJob(
      req.user,
      {
        reportType: req.body.reportType,
        outputFormat: req.body.outputFormat,
        filters: req.body.filters ?? {},
        async: req.body.async,
      },
      req.ip,
    );

    sendSuccess(res, {
      statusCode: result.isAsync ? 202 : 201,
      message: result.isAsync
        ? 'Report generation job queued'
        : `Report generation ${result.job.status}`,
      data: { job: result.job },
    });
  },

  async getJob(req: Request, res: Response): Promise<void> {
    const job = await reportService.getReportJob(String(req.params.id));
    sendSuccess(res, {
      message: 'Report job retrieved',
      data: { job },
    });
  },

  async downloadJob(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const mode = req.query.mode === 'signed-url' ? 'signed-url' : 'stream';
    const result = await reportService.downloadReportJob(
      req.user,
      String(req.params.id),
      mode,
      req.ip,
    );

    if (result.mode === 'signed-url') {
      sendSuccess(res, {
        message: 'Short-lived signed report download URL generated',
        data: {
          signedUrl: result.signedUrl,
          expiresInSeconds: result.expiresInSeconds,
          fileName: result.fileName,
          mimeType: result.mimeType,
        },
      });
      return;
    }

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(result.buffer);
  },

  async deleteJob(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    await reportService.deleteReportJob(req.user, String(req.params.id), req.ip);
    sendSuccess(res, {
      message: 'Report job deleted successfully',
      data: { deleted: true },
    });
  },
};
