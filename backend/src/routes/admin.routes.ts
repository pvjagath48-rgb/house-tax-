import { Router } from 'express';
import { adminController } from '../controllers/admin.controller.js';
import { adminManagementController } from '../controllers/adminManagement.controller.js';
import { analyticsController } from '../controllers/analytics.controller.js';
import { reportController } from '../controllers/report.controller.js';
import { taxController } from '../controllers/tax.controller.js';
import { authenticateUser, requireAdmin, requireSuperAdmin } from '../middleware/auth.js';
import { asyncHandler, validateRequest } from '../middleware/validate.js';
import {
  adminActivityLogsQuerySchema,
  adminCitizensQuerySchema,
  adminDefaultersQuerySchema,
  adminPaymentsQuerySchema,
  adminSystemNotificationsQuerySchema,
  createWardSchema,
  sendAdminNotificationSchema,
  toggleCitizenStatusSchema,
  updateSettingsSchema,
  updateUserRoleSchema,
  updateWardSchema,
} from '../validators/adminManagement.validator.js';
import {
  analyticsCollectionsQuerySchema,
  analyticsFilterQuerySchema,
} from '../validators/analytics.validator.js';
import {
  adminCommunicationsQuerySchema,
  sendAnnouncementSchema,
} from '../validators/communication.validator.js';
import { uuidParamSchema } from '../validators/common.validator.js';
import { dashboardFilterSchema, rejectUpiPaymentSchema } from '../validators/payment.validator.js';
import {
  adminPropertiesQuerySchema,
  rejectPropertySchema,
} from '../validators/property.validator.js';
import {
  downloadReportQuerySchema,
  generateReportJobSchema,
  listReportJobsQuerySchema,
} from '../validators/report.validator.js';
import {
  adminAssessmentsQuerySchema,
  createTaxRuleSchema,
  generateAssessmentSchema,
  updateTaxRuleSchema,
} from '../validators/tax.validator.js';

const adminRouter = Router();

adminRouter.use(authenticateUser, requireAdmin);

// Properties & Citizens
adminRouter.get(
  '/properties',
  validateRequest({ query: adminPropertiesQuerySchema }),
  asyncHandler(adminController.listProperties),
);
adminRouter.get(
  '/properties/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(adminController.getProperty),
);
adminRouter.patch(
  '/properties/:id/approve',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(adminController.approveProperty),
);
adminRouter.patch(
  '/properties/:id/reject',
  validateRequest({ params: uuidParamSchema, body: rejectPropertySchema }),
  asyncHandler(adminController.rejectProperty),
);
adminRouter.get(
  '/citizens',
  validateRequest({ query: adminCitizensQuerySchema }),
  asyncHandler(adminController.listCitizens),
);
adminRouter.get(
  '/citizens/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(adminController.getCitizen),
);
adminRouter.patch(
  '/citizens/:id/status',
  validateRequest({ params: uuidParamSchema, body: toggleCitizenStatusSchema }),
  asyncHandler(adminManagementController.toggleCitizenStatus),
);

// Tax Rules
adminRouter.get('/tax/rules', asyncHandler(taxController.adminListRules));
adminRouter.post(
  '/tax/rules',
  validateRequest({ body: createTaxRuleSchema }),
  asyncHandler(taxController.adminCreateRule),
);
adminRouter.patch(
  '/tax/rules/:id',
  validateRequest({ params: uuidParamSchema, body: updateTaxRuleSchema }),
  asyncHandler(taxController.adminUpdateRule),
);
adminRouter.patch(
  '/tax/rules/:id/deactivate',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(taxController.adminDeactivateRule),
);
adminRouter.patch(
  '/tax/rules/:id/activate',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(taxController.adminActivateRule),
);

// Assessments
adminRouter.post(
  '/assessments/preview',
  validateRequest({ body: generateAssessmentSchema }),
  asyncHandler(taxController.adminPreviewAssessment),
);
adminRouter.post(
  '/assessments',
  validateRequest({ body: generateAssessmentSchema }),
  asyncHandler(taxController.adminGenerateAssessment),
);
adminRouter.get(
  '/assessments',
  validateRequest({ query: adminAssessmentsQuerySchema }),
  asyncHandler(taxController.adminListAssessments),
);
adminRouter.get(
  '/assessments/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(taxController.adminGetAssessment),
);

// Payments & Defaulters
adminRouter.get('/payments/upi', asyncHandler(adminManagementController.listUpiPayments));
adminRouter.post('/payments/upi/:id/verify', validateRequest({ params: uuidParamSchema }), asyncHandler(adminManagementController.verifyUpiPayment));
adminRouter.post('/payments/upi/:id/reject', validateRequest({ params: uuidParamSchema, body: rejectUpiPaymentSchema }), asyncHandler(adminManagementController.rejectUpiPayment));
adminRouter.get(
  '/payments',
  validateRequest({ query: adminPaymentsQuerySchema }),
  asyncHandler(adminManagementController.listPayments),
);
adminRouter.get(
  '/defaulters',
  validateRequest({ query: adminDefaultersQuerySchema }),
  asyncHandler(adminManagementController.listDefaulters),
);
adminRouter.post(
  '/defaulters/:id/remind',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(adminManagementController.remindDefaulter),
);

// Ward Management
adminRouter.get('/wards', asyncHandler(adminManagementController.listWards));
adminRouter.post(
  '/wards',
  validateRequest({ body: createWardSchema }),
  asyncHandler(adminManagementController.createWard),
);
adminRouter.patch(
  '/wards/:id',
  validateRequest({ params: uuidParamSchema, body: updateWardSchema }),
  asyncHandler(adminManagementController.updateWard),
);
adminRouter.delete(
  '/wards/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(adminManagementController.deleteWard),
);

// Reports & Notifications
adminRouter.get('/reports/catalog', reportController.getCatalog);
adminRouter.get(
  '/reports/jobs',
  validateRequest({ query: listReportJobsQuerySchema }),
  asyncHandler(reportController.listOrGeneratePreview),
);
adminRouter.get(
  '/reports',
  validateRequest({ query: listReportJobsQuerySchema }),
  asyncHandler(reportController.listOrGeneratePreview),
);
adminRouter.post(
  '/reports/generate',
  validateRequest({ body: generateReportJobSchema }),
  asyncHandler(reportController.generateJob),
);
adminRouter.get(
  '/reports/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(reportController.getJob),
);
adminRouter.get(
  '/reports/:id/download',
  validateRequest({ params: uuidParamSchema, query: downloadReportQuerySchema }),
  asyncHandler(reportController.downloadJob),
);
adminRouter.delete(
  '/reports/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(reportController.deleteJob),
);
adminRouter.get(
  '/notifications',
  validateRequest({ query: adminSystemNotificationsQuerySchema }),
  asyncHandler(adminManagementController.listNotifications),
);
adminRouter.post(
  '/notifications',
  validateRequest({ body: sendAdminNotificationSchema }),
  asyncHandler(adminManagementController.sendNotification),
);

// Communication Engine & Templates
adminRouter.get(
  '/communications',
  validateRequest({ query: adminCommunicationsQuerySchema }),
  asyncHandler(adminManagementController.listCommunications),
);
adminRouter.get('/communications/templates', adminManagementController.listTemplates);
adminRouter.get(
  '/communications/templates/:name/preview',
  adminManagementController.previewTemplate,
);
adminRouter.get(
  '/communications/:id',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(adminManagementController.getCommunicationDetail),
);
adminRouter.post(
  '/communications/announcements',
  validateRequest({ body: sendAnnouncementSchema }),
  asyncHandler(adminManagementController.sendAnnouncement),
);
adminRouter.post(
  '/communications/:id/retry',
  validateRequest({ params: uuidParamSchema }),
  asyncHandler(adminManagementController.retryCommunication),
);

// Settings & Super Admin Privileges
adminRouter.get('/settings', asyncHandler(adminManagementController.getSettings));
adminRouter.patch(
  '/settings',
  requireSuperAdmin,
  validateRequest({ body: updateSettingsSchema }),
  asyncHandler(adminManagementController.updateSettings),
);
adminRouter.get('/users', requireSuperAdmin, asyncHandler(adminManagementController.listUsers));
adminRouter.patch(
  '/users/:id/role',
  requireSuperAdmin,
  validateRequest({ params: uuidParamSchema, body: updateUserRoleSchema }),
  asyncHandler(adminManagementController.updateUserRole),
);

// Phase 11 Advanced Analytics
adminRouter.get(
  '/analytics/bundle',
  validateRequest({ query: analyticsCollectionsQuerySchema }),
  asyncHandler(analyticsController.bundle),
);
adminRouter.get(
  '/analytics/overview',
  validateRequest({ query: analyticsFilterQuerySchema }),
  asyncHandler(analyticsController.overview),
);
adminRouter.get(
  '/analytics/collections',
  validateRequest({ query: analyticsCollectionsQuerySchema }),
  asyncHandler(analyticsController.collections),
);
adminRouter.get(
  '/analytics/wards',
  validateRequest({ query: analyticsFilterQuerySchema }),
  asyncHandler(analyticsController.wards),
);
adminRouter.get(
  '/analytics/properties',
  validateRequest({ query: analyticsFilterQuerySchema }),
  asyncHandler(analyticsController.properties),
);
adminRouter.get(
  '/analytics/payments',
  validateRequest({ query: analyticsFilterQuerySchema }),
  asyncHandler(analyticsController.payments),
);
adminRouter.get(
  '/analytics/assessments',
  validateRequest({ query: analyticsFilterQuerySchema }),
  asyncHandler(analyticsController.assessments),
);
adminRouter.get(
  '/analytics/outstanding',
  validateRequest({ query: analyticsFilterQuerySchema }),
  asyncHandler(analyticsController.outstanding),
);

// Dashboard Analytics (Legacy & Summary Feed)
adminRouter.get(
  '/dashboard/overview',
  validateRequest({ query: dashboardFilterSchema }),
  asyncHandler(adminController.dashboardOverview),
);
adminRouter.get(
  '/dashboard/collections',
  validateRequest({ query: dashboardFilterSchema }),
  asyncHandler(adminController.dashboardCollections),
);
adminRouter.get(
  '/dashboard/properties',
  validateRequest({ query: dashboardFilterSchema }),
  asyncHandler(adminController.dashboardProperties),
);
adminRouter.get(
  '/dashboard/wards',
  validateRequest({ query: dashboardFilterSchema }),
  asyncHandler(adminController.dashboardWards),
);
adminRouter.get(
  '/dashboard/recent-activity',
  validateRequest({ query: adminActivityLogsQuerySchema }),
  asyncHandler(adminController.dashboardRecentActivity),
);

export { adminRouter };
