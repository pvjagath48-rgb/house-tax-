import { apiDownloadBlob, apiRequest } from './api';
import type {
  AdminActivityLog,
  AdminOverview,
  AdminPaymentRecord,
  AdminUserSummary,
  AdvancedPropertyDistribution,
  AdvancedWardAnalytics,
  AnalyticsFilterParams,
  AnalyticsOverview,
  AssessmentAnalytics,
  CalculationMethod,
  CollectionTrendResponse,
  CommunicationDelivery,
  DefaulterRecord,
  DeliveryStatus,
  EmailTemplateDefinition,
  MonthlyCollectionPoint,
  NotificationCategory,
  NotificationItem,
  OutstandingAnalytics,
  PaginationMeta,
  PaymentStatusAnalytics,
  Property,
  PropertyDistribution,
  PropertyDocument,
  PropertyType,
  ReportCatalogItem,
  ReportCategory,
  ReportJob,
  ReportOutputFormat,
  SystemSettings,
  TaxAssessment,
  TaxAssessmentItem,
  TaxRule,
  UsageCategory,
  UserProfile,
  UserRole,
  VerificationStatus,
  Ward,
  WardAnalytics,
} from '../types/portal';

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export interface TaxRuleInput {
  ruleName: string;
  wardId?: string | null;
  propertyType: PropertyType;
  usageCategory: UsageCategory;
  calculationMethod: CalculationMethod;
  baseRatePerSqft: number;
  landRatePerSqft: number;
  fixedCharge: number;
  rebatePercent: number;
  penaltyPercent: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  dueDateDays: number;
}

export interface AssessmentPreviewResponse {
  property: Property;
  rule: TaxRule;
  financialYear: string;
  dueDate: string;
  calculation: {
    taxableValue: number;
    baseTax: number;
    rebateAmount: number;
    penaltyAmount: number;
    totalPayable: number;
    items: Array<{
      item_code: string;
      label: string;
      amount: number;
      item_type: 'charge' | 'rebate' | 'penalty';
    }>;
  };
}

export const adminService = {
  // Phase 11 Advanced Analytics
  async getAnalyticsBundle(
    params: AnalyticsFilterParams & { granularity?: 'daily' | 'monthly' | 'yearly' } = {},
    signal?: AbortSignal,
  ) {
    const res = await apiRequest<{
      overview: AnalyticsOverview;
      collections: CollectionTrendResponse;
      wards: AdvancedWardAnalytics[];
      properties: AdvancedPropertyDistribution;
      payments: PaymentStatusAnalytics;
      assessments: AssessmentAnalytics;
      outstanding: OutstandingAnalytics;
    }>(`/admin/analytics/bundle${toQuery({ ...params })}`, { signal });
    return res.data;
  },

  async getAnalyticsOverview(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
    const res = await apiRequest<AnalyticsOverview>(
      `/admin/analytics/overview${toQuery({ ...params })}`,
      { signal },
    );
    return res.data;
  },

  async getAnalyticsCollections(
    params: AnalyticsFilterParams & { granularity?: 'daily' | 'monthly' | 'yearly' } = {},
    signal?: AbortSignal,
  ) {
    const res = await apiRequest<CollectionTrendResponse>(
      `/admin/analytics/collections${toQuery({ ...params })}`,
      { signal },
    );
    return res.data;
  },

  async getAnalyticsWards(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
    const res = await apiRequest<AdvancedWardAnalytics[]>(
      `/admin/analytics/wards${toQuery({ ...params })}`,
      { signal },
    );
    return res.data;
  },

  async getAnalyticsProperties(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
    const res = await apiRequest<AdvancedPropertyDistribution>(
      `/admin/analytics/properties${toQuery({ ...params })}`,
      { signal },
    );
    return res.data;
  },

  async getAnalyticsPayments(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
    const res = await apiRequest<PaymentStatusAnalytics>(
      `/admin/analytics/payments${toQuery({ ...params })}`,
      { signal },
    );
    return res.data;
  },

  async getAnalyticsAssessments(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
    const res = await apiRequest<AssessmentAnalytics>(
      `/admin/analytics/assessments${toQuery({ ...params })}`,
      { signal },
    );
    return res.data;
  },

  async getAnalyticsOutstanding(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
    const res = await apiRequest<OutstandingAnalytics>(
      `/admin/analytics/outstanding${toQuery({ ...params })}`,
      { signal },
    );
    return res.data;
  },

  // Dashboard Analytics (Legacy & Summary Feed)
  async getOverview(params: { from?: string; to?: string } = {}, signal?: AbortSignal) {
    const res = await apiRequest<AdminOverview>(`/admin/dashboard/overview${toQuery(params)}`, {
      signal,
    });
    return res.data;
  },

  async getCollections(params: { from?: string; to?: string } = {}, signal?: AbortSignal) {
    const res = await apiRequest<MonthlyCollectionPoint[]>(
      `/admin/dashboard/collections${toQuery(params)}`,
      { signal },
    );
    return res.data;
  },

  async getPropertyDistribution(params: { from?: string; to?: string } = {}, signal?: AbortSignal) {
    const res = await apiRequest<PropertyDistribution>(
      `/admin/dashboard/properties${toQuery(params)}`,
      { signal },
    );
    return res.data;
  },

  async getWardBreakdown(params: { from?: string; to?: string } = {}, signal?: AbortSignal) {
    const res = await apiRequest<WardAnalytics[]>(`/admin/dashboard/wards${toQuery(params)}`, {
      signal,
    });
    return res.data;
  },

  async getActivityLogs(
    params: {
      page?: number;
      limit?: number;
      action?: string;
      actorId?: string;
      search?: string;
      from?: string;
      to?: string;
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<AdminActivityLog[], PaginationMeta>(
      `/admin/dashboard/recent-activity${toQuery(params)}`,
      { signal },
    );
  },

  // Citizens
  async listCitizens(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      wardId?: string;
      isActive?: string;
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<UserProfile[], PaginationMeta>(`/admin/citizens${toQuery(params)}`, {
      signal,
    });
  },

  async getCitizen(citizenId: string, signal?: AbortSignal) {
    const res = await apiRequest<{
      citizen: UserProfile;
      properties: Property[];
      assessments: TaxAssessment[];
      payments: AdminPaymentRecord[];
    }>(`/admin/citizens/${citizenId}`, { signal });
    return res.data;
  },

  async toggleCitizenStatus(citizenId: string, isActive: boolean) {
    const res = await apiRequest<{ citizen: UserProfile }>(`/admin/citizens/${citizenId}/status`, {
      method: 'PATCH',
      body: { isActive },
    });
    return res.data.citizen;
  },

  // Properties & Verification
  async listProperties(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      wardId?: string;
      propertyType?: PropertyType | '';
      verificationStatus?: VerificationStatus | '';
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<Property[], PaginationMeta>(`/admin/properties${toQuery(params)}`, {
      signal,
    });
  },

  async getProperty(propertyId: string, signal?: AbortSignal) {
    const res = await apiRequest<{
      property: Property;
      documents: PropertyDocument[];
      owner: UserProfile | null;
      ward: Ward | null;
      assessments: TaxAssessment[];
      verificationLogs: AdminActivityLog[];
    }>(`/admin/properties/${propertyId}`, { signal });
    return res.data;
  },

  async approveProperty(propertyId: string) {
    const res = await apiRequest<{ property: Property }>(
      `/admin/properties/${propertyId}/approve`,
      {
        method: 'PATCH',
      },
    );
    return res.data.property;
  },

  async rejectProperty(propertyId: string, reason: string) {
    const res = await apiRequest<{ property: Property }>(`/admin/properties/${propertyId}/reject`, {
      method: 'PATCH',
      body: { reason },
    });
    return res.data.property;
  },

  async getDocumentSignedUrl(documentId: string) {
    const res = await apiRequest<{ signedUrl: string }>(`/documents/${documentId}`);
    return res.data.signedUrl;
  },

  // Tax Rules
  async listTaxRules(signal?: AbortSignal) {
    const res = await apiRequest<TaxRule[]>('/admin/tax/rules', { signal });
    return res.data;
  },

  async createTaxRule(payload: TaxRuleInput) {
    const res = await apiRequest<{ rule: TaxRule }>('/admin/tax/rules', {
      method: 'POST',
      body: payload,
    });
    return res.data.rule;
  },

  async updateTaxRule(ruleId: string, payload: Partial<TaxRuleInput>) {
    const res = await apiRequest<{ rule: TaxRule }>(`/admin/tax/rules/${ruleId}`, {
      method: 'PATCH',
      body: payload,
    });
    return res.data.rule;
  },

  async deactivateTaxRule(ruleId: string) {
    const res = await apiRequest<{ rule: TaxRule }>(`/admin/tax/rules/${ruleId}/deactivate`, {
      method: 'PATCH',
    });
    return res.data.rule;
  },

  async activateTaxRule(ruleId: string) {
    const res = await apiRequest<{ rule: TaxRule }>(`/admin/tax/rules/${ruleId}/activate`, {
      method: 'PATCH',
    });
    return res.data.rule;
  },

  // Assessments
  async listAssessments(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      status?: string;
      financialYear?: string;
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<TaxAssessment[], PaginationMeta>(`/admin/assessments${toQuery(params)}`, {
      signal,
    });
  },

  async getAssessment(assessmentId: string, signal?: AbortSignal) {
    const res = await apiRequest<{ assessment: TaxAssessment; items: TaxAssessmentItem[] }>(
      `/admin/assessments/${assessmentId}`,
      { signal },
    );
    return res.data;
  },

  async previewAssessment(payload: {
    propertyId: string;
    financialYear: string;
    taxRuleId?: string;
    applyRebate?: boolean;
    applyPenalty?: boolean;
    authorizeDuplicate?: boolean;
  }) {
    const res = await apiRequest<AssessmentPreviewResponse>('/admin/assessments/preview', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async generateAssessment(payload: {
    propertyId: string;
    financialYear: string;
    taxRuleId?: string;
    applyRebate?: boolean;
    applyPenalty?: boolean;
    authorizeDuplicate?: boolean;
  }) {
    const res = await apiRequest<{ assessment: TaxAssessment; items: TaxAssessmentItem[] }>(
      '/admin/assessments',
      {
        method: 'POST',
        body: payload,
      },
    );
    return res.data;
  },

  // Payments & Defaulters
  async listPayments(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      status?: string;
      provider?: string;
      from?: string;
      to?: string;
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<AdminPaymentRecord[], PaginationMeta>(`/admin/payments${toQuery(params)}`, {
      signal,
    });
  },

  async listUpiPayments(params: { page?: number; limit?: number; status?: string } = {}, signal?: AbortSignal) {
    return apiRequest<AdminPaymentRecord[], PaginationMeta>(`/admin/payments/upi${toQuery(params)}`, { signal });
  },

  async verifyUpiPayment(paymentId: string) {
    const res = await apiRequest<{ payment_id: string; receipt_id: string }>(`/admin/payments/upi/${paymentId}/verify`, { method: 'POST' });
    return res.data;
  },

  async rejectUpiPayment(paymentId: string, reason: string) {
    const res = await apiRequest<{ payment: AdminPaymentRecord }>(`/admin/payments/upi/${paymentId}/reject`, { method: 'POST', body: { reason } });
    return res.data.payment;
  },

  async listDefaulters(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      wardId?: string;
      financialYear?: string;
      minOutstanding?: string;
      minOverdueDays?: string;
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<DefaulterRecord[], PaginationMeta>(`/admin/defaulters${toQuery(params)}`, {
      signal,
    });
  },

  async remindDefaulter(assessmentId: string) {
    const res = await apiRequest<{ notification: NotificationItem }>(
      `/admin/defaulters/${assessmentId}/remind`,
      { method: 'POST' },
    );
    return res.data.notification;
  },

  // Ward Management
  async listWards(signal?: AbortSignal) {
    const res = await apiRequest<WardAnalytics[]>('/admin/wards', { signal });
    return res.data;
  },

  async createWard(payload: { code: string; name: string; zone: string; isActive: boolean }) {
    const res = await apiRequest<{ ward: Ward }>('/admin/wards', {
      method: 'POST',
      body: payload,
    });
    return res.data.ward;
  },

  async updateWard(
    wardId: string,
    payload: { code?: string; name?: string; zone?: string; isActive?: boolean },
  ) {
    const res = await apiRequest<{ ward: Ward }>(`/admin/wards/${wardId}`, {
      method: 'PATCH',
      body: payload,
    });
    return res.data.ward;
  },

  async deleteWard(wardId: string) {
    await apiRequest(`/admin/wards/${wardId}`, { method: 'DELETE' });
  },

  // Reports & Report Jobs
  async getReportCatalog(signal?: AbortSignal) {
    const res = await apiRequest<ReportCatalogItem[]>('/admin/reports/catalog', { signal });
    return res.data;
  },

  async listReportJobs(
    params: {
      page?: number;
      limit?: number;
      reportType?: ReportCategory | '';
      status?: string;
      format?: ReportOutputFormat | '';
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<ReportJob[], PaginationMeta & { catalog?: ReportCatalogItem[] }>(
      `/admin/reports/jobs${toQuery(params)}`,
      { signal },
    );
  },

  async generateReportJob(payload: {
    reportType: ReportCategory;
    outputFormat: ReportOutputFormat;
    filters: AnalyticsFilterParams & { search?: string; verificationStatus?: string };
    async?: boolean;
  }) {
    const cleanFilters: Record<string, string> = {};
    Object.entries(payload.filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        cleanFilters[k] = String(v);
      }
    });
    const res = await apiRequest<{ job: ReportJob }>('/admin/reports/generate', {
      method: 'POST',
      body: {
        reportType: payload.reportType,
        outputFormat: payload.outputFormat,
        filters: cleanFilters,
        async: payload.async,
      },
    });
    return res.data.job;
  },

  async getReportJob(jobId: string, signal?: AbortSignal) {
    const res = await apiRequest<{ job: ReportJob }>(`/admin/reports/${jobId}`, { signal });
    return res.data.job;
  },

  async downloadReportJobBlob(jobId: string) {
    return apiDownloadBlob(`/admin/reports/${jobId}/download?mode=stream`);
  },

  async getReportJobSignedUrl(jobId: string) {
    const res = await apiRequest<{
      signedUrl: string;
      expiresInSeconds: number;
      fileName: string;
      mimeType: string;
    }>(`/admin/reports/${jobId}/download?mode=signed-url`);
    return res.data;
  },

  async deleteReportJob(jobId: string) {
    await apiRequest(`/admin/reports/${jobId}`, { method: 'DELETE' });
  },

  async getReport(
    params: {
      category: ReportCategory;
      from?: string;
      to?: string;
      wardId?: string;
      financialYear?: string;
      month?: string;
      quarter?: string;
      propertyType?: string;
      assessmentStatus?: string;
      paymentStatus?: string;
      search?: string;
    },
    signal?: AbortSignal,
  ) {
    return apiRequest<
      Array<Record<string, string | number | boolean | null>>,
      {
        category: string;
        reportType?: string;
        title?: string;
        description?: string;
        generatedAt?: string;
        timezone?: string;
        appliedFilters?: Record<string, string>;
        summaryMetrics?: Array<{ label: string; value: string }>;
        columns?: Array<{ key: string; label: string; type?: string }>;
        count: number;
      }
    >(`/admin/reports${toQuery({ ...params, format: 'json' })}`, { signal });
  },

  async downloadReport(params: {
    category: ReportCategory;
    format: 'csv' | 'xlsx' | 'pdf';
    from?: string;
    to?: string;
    wardId?: string;
    financialYear?: string;
    month?: string;
    quarter?: string;
    propertyType?: string;
    assessmentStatus?: string;
    paymentStatus?: string;
    search?: string;
  }) {
    return apiDownloadBlob(`/admin/reports${toQuery(params)}`);
  },

  // Notifications
  async listNotifications(
    params: { page?: number; limit?: number; type?: string } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<NotificationItem[], PaginationMeta>(
      `/admin/notifications${toQuery(params)}`,
      { signal },
    );
  },

  async sendNotification(payload: {
    targetScope: 'user' | 'ward' | 'all_citizens';
    userId?: string;
    wardId?: string;
    type: 'system_announcement' | 'property_notice' | 'payment_reminder';
    title: string;
    message: string;
  }) {
    const res = await apiRequest<{ sentCount: number }>('/admin/notifications', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  // System Settings & Super Admin RBAC
  async getSettings(signal?: AbortSignal) {
    const res = await apiRequest<SystemSettings>('/admin/settings', { signal });
    return res.data;
  },

  async updateSettings(payload: Partial<SystemSettings>) {
    const res = await apiRequest<SystemSettings>('/admin/settings', {
      method: 'PATCH',
      body: payload,
    });
    return res.data;
  },

  async listUsers(signal?: AbortSignal) {
    const res = await apiRequest<AdminUserSummary[]>('/admin/users', { signal });
    return res.data;
  },

  async updateUserRole(userId: string, role: UserRole) {
    const res = await apiRequest<{ user: AdminUserSummary }>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: { role },
    });
    return res.data.user;
  },

  // Communication Engine & Delivery Tracking
  async listCommunications(
    params: {
      page?: number;
      limit?: number;
      category?: NotificationCategory | '';
      status?: DeliveryStatus | '';
      search?: string;
      from?: string;
      to?: string;
    } = {},
    signal?: AbortSignal,
  ) {
    return apiRequest<
      CommunicationDelivery[],
      PaginationMeta & {
        emailConfig?: {
          configured: boolean;
          emailEnabled: boolean;
          liveDeliveryActive: boolean;
          mode: string;
          fromAddress: string;
          warnings: string[];
        };
      }
    >(`/admin/communications${toQuery(params)}`, { signal });
  },

  async retryCommunication(deliveryId: string) {
    const res = await apiRequest<{ communication: CommunicationDelivery }>(
      `/admin/communications/${deliveryId}/retry`,
      { method: 'POST' },
    );
    return res.data.communication;
  },

  async sendAnnouncement(payload: {
    targetScope: 'user' | 'ward' | 'all_citizens';
    userId?: string;
    wardId?: string;
    type: 'system_announcement' | 'property_notice' | 'payment_reminder';
    title: string;
    message: string;
    confirmLargeAudience: boolean;
  }) {
    const res = await apiRequest<{ recipientCount: number; deliveredCount: number }>(
      '/admin/communications/announcements',
      { method: 'POST', body: payload },
    );
    return res.data;
  },

  async listEmailTemplates(signal?: AbortSignal) {
    const res = await apiRequest<{
      templates: EmailTemplateDefinition[];
      emailConfig: {
        configured: boolean;
        emailEnabled: boolean;
        liveDeliveryActive: boolean;
        mode: string;
        fromAddress: string;
        warnings: string[];
      };
    }>('/admin/communications/templates', { signal });
    return res.data;
  },

  async previewEmailTemplate(name: string, signal?: AbortSignal) {
    const res = await apiRequest<{
      template: EmailTemplateDefinition;
      rendered: { subject: string; html: string; text: string };
    }>(`/admin/communications/templates/${name}/preview`, { signal });
    return res.data;
  },
};
