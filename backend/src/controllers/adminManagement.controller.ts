import type { Request, Response } from 'express';
import { invalidateAuthCacheByUserId } from '../middleware/auth.js';
import { adminManagementService,
  renderReportCsv,
  renderReportPdf,
  type ReportCategory,
} from '../services/adminManagement.service.js';
import { communicationService } from '../services/communication.service.js';
import type { EmailTemplateName } from '../services/emailTemplates.js';
import type { DeliveryStatus, NotificationCategory } from '../types/domain.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const adminManagementController = {
  async listUpiPayments(req: Request, res: Response): Promise<void> {
    const result = await adminManagementService.listUpiSubmissions({ page: Number(req.query.page ?? 1), limit: Number(req.query.limit ?? 20), status: req.query.status ? String(req.query.status) : undefined });
    sendSuccess(res, { message: 'UPI payment submissions retrieved', data: result.items, meta: { page: Number(req.query.page ?? 1), limit: Number(req.query.limit ?? 20), total: result.total } });
  },

  async verifyUpiPayment(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const result = await adminManagementService.verifyUpiPayment(req.user, String(req.params.id));
    sendSuccess(res, { message: 'UPI payment verified and receipt issued', data: result });
  },

  async rejectUpiPayment(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const payment = await adminManagementService.rejectUpiPayment(req.user, String(req.params.id), String(req.body.reason));
    sendSuccess(res, { message: 'UPI payment rejected', data: { payment } });
  },
  async toggleCitizenStatus(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const updated = await adminManagementService.toggleCitizenStatus(
      req.user,
      String(req.params.id),
      Boolean(req.body.isActive),
      req.ip,
    );
    invalidateAuthCacheByUserId(updated.id);
    sendSuccess(res, {
      message: updated.is_active ? 'Citizen account reactivated' : 'Citizen account deactivated',
      data: { citizen: updated },
    });
  },

  async listPayments(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await adminManagementService.listPayments({
      page,
      limit,
      search: req.query.search ? String(req.query.search) : undefined,
      status: req.query.status ? String(req.query.status) : undefined,
      provider: req.query.provider ? String(req.query.provider) : undefined,
      from: req.query.from ? String(req.query.from) : undefined,
      to: req.query.to ? String(req.query.to) : undefined,
    });
    sendSuccess(res, {
      message: 'Payment records retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async listDefaulters(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await adminManagementService.listDefaulters({
      page,
      limit,
      search: req.query.search ? String(req.query.search) : undefined,
      wardId: req.query.wardId ? String(req.query.wardId) : undefined,
      financialYear: req.query.financialYear ? String(req.query.financialYear) : undefined,
      minOutstanding:
        req.query.minOutstanding !== undefined ? Number(req.query.minOutstanding) : undefined,
      minOverdueDays:
        req.query.minOverdueDays !== undefined ? Number(req.query.minOverdueDays) : undefined,
    });
    sendSuccess(res, {
      message: 'Outstanding overdue assessments retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async remindDefaulter(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const notification = await adminManagementService.remindDefaulter(
      req.user,
      String(req.params.id),
      req.ip,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: 'Payment reminder notification dispatched',
      data: { notification },
    });
  },

  async listWards(_req: Request, res: Response): Promise<void> {
    const wards = await adminManagementService.listWardsWithStats();
    sendSuccess(res, {
      message: 'Ward directory and analytics retrieved',
      data: wards,
    });
  },

  async createWard(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const ward = await adminManagementService.createWard(req.user, req.body, req.ip);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Ward created successfully',
      data: { ward },
    });
  },

  async updateWard(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const ward = await adminManagementService.updateWard(
      req.user,
      String(req.params.id),
      req.body,
      req.ip,
    );
    sendSuccess(res, {
      message: 'Ward updated successfully',
      data: { ward },
    });
  },

  async deleteWard(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    await adminManagementService.deleteWard(req.user, String(req.params.id), req.ip);
    sendSuccess(res, {
      message: 'Ward deleted successfully',
      data: { deleted: true },
    });
  },

  async getReports(req: Request, res: Response): Promise<void> {
    const category = (
      req.query.category ? String(req.query.category) : 'tax_assessment'
    ) as ReportCategory;
    const format = req.query.format ? String(req.query.format) : 'json';

    const rows = await adminManagementService.generateReport({
      category,
      from: req.query.from ? String(req.query.from) : undefined,
      to: req.query.to ? String(req.query.to) : undefined,
      wardId: req.query.wardId ? String(req.query.wardId) : undefined,
      financialYear: req.query.financialYear ? String(req.query.financialYear) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
    });

    if (format === 'csv') {
      const csv = renderReportCsv(rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="NIVARA-${category}.csv"`);
      res.status(200).send(csv);
      return;
    }

    if (format === 'pdf') {
      const pdf = await renderReportPdf(category.replace(/_/g, ' ').toUpperCase(), rows);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="NIVARA-${category}.pdf"`);
      res.status(200).send(pdf);
      return;
    }

    sendSuccess(res, {
      message: 'Report generated',
      data: rows,
      meta: { category, count: rows.length },
    });
  },

  async listNotifications(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const type = req.query.type ? String(req.query.type) : undefined;
    const result = await adminManagementService.listSystemNotifications({ page, limit, type });
    sendSuccess(res, {
      message: 'System notifications retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async sendNotification(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const result = await adminManagementService.sendAdminNotification(req.user, req.body, req.ip);
    sendSuccess(res, {
      statusCode: 201,
      message: `Notification dispatched to ${result.sentCount} recipient(s)`,
      data: result,
    });
  },

  async getSettings(_req: Request, res: Response): Promise<void> {
    const settings = await adminManagementService.getSettings();
    sendSuccess(res, {
      message: 'System settings retrieved',
      data: settings,
    });
  },

  async updateSettings(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const updated = await adminManagementService.updateSettings(req.user, req.body, req.ip);
    sendSuccess(res, {
      message: 'System settings updated by Super Admin',
      data: updated,
    });
  },

  async listUsers(_req: Request, res: Response): Promise<void> {
    const users = await adminManagementService.listUsersForSuperAdmin();
    sendSuccess(res, {
      message: 'User roles directory retrieved',
      data: users,
    });
  },

  async updateUserRole(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const updated = await adminManagementService.updateUserRole(
      req.user,
      String(req.params.id),
      req.body.role,
      req.ip,
    );
    invalidateAuthCacheByUserId(updated.id);
    sendSuccess(res, {
      message: 'User role updated',
      data: { user: updated },
    });
  },

  async listCommunications(req: Request, res: Response): Promise<void> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await communicationService.listDeliveries({
      page,
      limit,
      category: req.query.category
        ? (String(req.query.category) as NotificationCategory)
        : undefined,
      status: req.query.status ? (String(req.query.status) as DeliveryStatus) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      from: req.query.from ? String(req.query.from) : undefined,
      to: req.query.to ? String(req.query.to) : undefined,
    });
    sendSuccess(res, {
      message: 'Communication delivery history retrieved',
      data: result.items,
      meta: {
        page,
        limit,
        total: result.total,
        emailConfig: communicationService.getEmailConfig(),
      },
    });
  },

  async getCommunicationDetail(req: Request, res: Response): Promise<void> {
    const record = await communicationService.getDeliveryDetail(String(req.params.id));
    sendSuccess(res, {
      message: 'Communication record retrieved',
      data: { communication: record },
    });
  },

  async retryCommunication(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const updated = await communicationService.adminRetryDelivery(
      req.user,
      String(req.params.id),
      req.ip,
    );
    sendSuccess(res, {
      message: `Retry outcome: ${updated.delivery_status}`,
      data: { communication: updated },
    });
  },

  async sendAnnouncement(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const result = await communicationService.sendAdminAnnouncement(req.user, req.body, req.ip);
    sendSuccess(res, {
      statusCode: 201,
      message: `Announcement dispatched to ${result.deliveredCount} of ${result.recipientCount} recipient(s)`,
      data: result,
    });
  },

  listTemplates(_req: Request, res: Response): void {
    sendSuccess(res, {
      message: 'Email template catalog retrieved',
      data: {
        templates: communicationService.listTemplates(),
        emailConfig: communicationService.getEmailConfig(),
      },
    });
  },

  previewTemplate(req: Request, res: Response): void {
    const preview = communicationService.previewTemplate(
      String(req.params.name) as EmailTemplateName,
    );
    sendSuccess(res, {
      message: 'Template preview rendered',
      data: preview,
    });
  },
};
