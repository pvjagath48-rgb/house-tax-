export type UserRole = 'citizen' | 'admin' | 'super_admin';

export type PropertyType =
  'residential' | 'commercial' | 'industrial' | 'mixed_use' | 'vacant_land';

export type UsageCategory = 'self_occupied' | 'rented' | 'commercial' | 'institutional';

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export type AssessmentStatus = 'unpaid' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';

export type PaymentStatus =
  | 'created'
  | 'pending'
  | 'pending_verification'
  | 'authorized'
  | 'verified'
  | 'failed'
  | 'rejected'
  | 'cancelled'
  | 'refunded'
  | 'partially_refunded';

export type DocumentType =
  'ownership_deed' | 'tax_history' | 'building_plan' | 'identity_proof' | 'other';

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number;
  tokenType?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  address: string | null;
  ward_id?: string | null;
  avatar_url?: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Ward {
  id: string;
  code: string;
  name: string;
  zone: string;
  is_active: boolean;
}

export interface Property {
  id: string;
  property_number: string;
  property_name?: string | null;
  owner_id: string;
  ward_id: string;
  address_line: string;
  city: string;
  postal_code: string;
  property_type: PropertyType;
  usage_category: UsageCategory;
  built_up_area_sqft: number;
  land_area_sqft: number;
  construction_year: number;
  floors: number;
  verification_status: VerificationStatus;
  rejection_reason: string | null;
  verified_by: string | null;
  verified_at: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface PropertyDocument {
  id: string;
  property_id: string;
  uploaded_by: string;
  document_type: DocumentType;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  verification_status: VerificationStatus;
  created_at: string;
}

export interface TaxAssessmentItem {
  id: string;
  assessment_id: string;
  item_code: string;
  label: string;
  amount: number;
  item_type: 'charge' | 'rebate' | 'penalty';
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TaxAssessment {
  id: string;
  assessment_number: string;
  property_id: string;
  owner_id: string;
  tax_rule_id: string;
  rule_version: number;
  financial_year: string;
  calculation_inputs: Record<string, unknown>;
  rule_snapshot: Record<string, unknown>;
  taxable_value: number;
  base_tax: number;
  rebate_amount: number;
  penalty_amount: number;
  total_payable: number;
  amount_paid: number;
  outstanding_amount: number;
  due_date: string;
  status: AssessmentStatus;
  issued_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  assessment_id: string;
  citizen_id: string;
  idempotency_key: string;
  provider: 'razorpay' | 'simulated' | 'upi_qr';
  is_simulated: boolean;
  gateway_order_id: string;
  gateway_payment_id: string | null;
  gateway_signature: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  payment_method: string | null;
  failure_reason: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  transaction_reference?: string | null;
  payment_date?: string | null;
  payment_remarks?: string | null;
  submitted_at?: string | null;
  rejection_reason?: string | null;
}

export interface Receipt {
  id: string;
  receipt_number: string;
  payment_id: string;
  assessment_id: string;
  property_id: string;
  citizen_id: string;
  financial_year: string;
  amount_paid: number;
  payment_date: string;
  payment_reference: string;
  transaction_status: string;
  is_simulated: boolean;
  receipt_snapshot: Record<string, unknown>;
  created_at: string;
}

export type NotificationCategory =
  'account' | 'property' | 'assessment' | 'payment' | 'reminder' | 'system';

export type DeliveryStatus = 'queued' | 'sent' | 'failed' | 'retrying' | 'permanently_failed';

export interface NotificationItem {
  id: string;
  user_id: string;
  type: string;
  category?: NotificationCategory;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  email_property_updates: boolean;
  email_assessment_updates: boolean;
  email_payment_updates: boolean;
  email_tax_reminders: boolean;
  email_announcements: boolean;
  in_app_enabled: boolean;
  updated_at: string;
}

export interface CommunicationDelivery {
  id: string;
  notification_id: string | null;
  user_id: string;
  channel: 'email' | 'in_app';
  category: NotificationCategory;
  recipient_email: string;
  template_name: string;
  subject: string;
  delivery_status: DeliveryStatus;
  provider: string;
  provider_reference: string | null;
  retry_count: number;
  max_retries: number;
  next_retry_at: string | null;
  error_category: string | null;
  error_message: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface EmailTemplateDefinition {
  name: string;
  label: string;
  category: NotificationCategory;
  description: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export type CalculationMethod = 'area_rate' | 'fixed_flat' | 'hybrid';

export interface TaxRule {
  id: string;
  rule_name: string;
  version: number;
  ward_id: string | null;
  property_type: PropertyType;
  usage_category: UsageCategory;
  calculation_method: CalculationMethod;
  base_rate_per_sqft: number;
  land_rate_per_sqft: number;
  fixed_charge: number;
  rebate_percent: number;
  penalty_percent: number;
  effective_from: string;
  effective_to: string | null;
  due_date_days: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminOverview {
  totalCitizens: number;
  totalProperties: number;
  approvedProperties: number;
  pendingPropertyApprovals: number;
  totalAssessedTax: number;
  totalSuccessfulCollections: number;
  outstandingTax: number;
  collectionPercentage: number;
}

export interface MonthlyCollectionPoint {
  month: string;
  totalCollected: number;
  transactionCount: number;
}

export interface PropertyDistribution {
  total: number;
  byPropertyType: Array<{ propertyType: PropertyType; count: number }>;
  byVerificationStatus: Array<{ status: VerificationStatus; count: number }>;
}

export interface WardAnalytics {
  wardId: string;
  wardCode: string;
  wardName: string;
  zone: string;
  propertyCount: number;
  totalAssessed: number;
  totalCollected: number;
  outstandingDues: number;
}

export interface AdminActivityLog {
  id: string;
  actor_id: string;
  actor_name?: string;
  actor_email?: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface AdminPaymentRecord extends Payment {
  property_number: string;
  financial_year: string;
  citizen_name: string;
  citizen_email: string;
}

export interface DefaulterRecord {
  assessment_id: string;
  assessment_number: string;
  citizen_id: string;
  citizen_name: string;
  citizen_email: string;
  property_id: string;
  property_number: string;
  ward_id: string;
  ward_name: string;
  financial_year: string;
  total_payable: number;
  amount_paid: number;
  outstanding_amount: number;
  due_date: string;
  overdue_days: number;
  status: AssessmentStatus;
}

export interface SystemSettings {
  platformName: string;
  supportEmail: string;
  activeFinancialYear: string;
  defaultDueDays: number;
  remindersEnabled: boolean;
  simulatedPaymentsBanner: boolean;
  environment: string;
  simulatedPaymentsEnabled: boolean;
  razorpayConfigured: boolean;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export type ReportCategory =
  | 'property_register'
  | 'property_registration'
  | 'citizen_register'
  | 'citizen'
  | 'property_verification'
  | 'tax_assessment'
  | 'payment_collection'
  | 'refund_report'
  | 'outstanding_dues'
  | 'defaulters'
  | 'ward_wise_collection'
  | 'ward_wise'
  | 'monthly_collection'
  | 'yearly_financial'
  | 'financial_year'
  | 'property_distribution'
  | 'payment_reconciliation';

export type ReportOutputFormat = 'csv' | 'xlsx' | 'pdf' | 'json';

export type ReportJobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface AnalyticsFilterParams {
  from?: string;
  to?: string;
  financialYear?: string;
  month?: string;
  quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4' | '';
  wardId?: string;
  propertyType?: PropertyType | '';
  assessmentStatus?: AssessmentStatus | '';
  paymentStatus?: PaymentStatus | '';
  timezone?: string;
}

export interface PeriodComparison {
  previousValue: number;
  changePercent: number | null;
  label: string;
}

export interface AnalyticsOverview {
  totalRegisteredProperties: number;
  totalVerifiedProperties: number;
  totalPendingProperties: number;
  totalRejectedProperties: number;
  totalAssessedTax: number;
  grossPaymentCollections: number;
  totalRefunds: number;
  netCollections: number;
  outstandingTaxBalance: number;
  collectionEfficiency: number;
  totalRegisteredCitizens: number;
  comparisons: Record<string, PeriodComparison> | null;
  metadata: {
    timezone: string;
    financialYearStartMonth: number;
    financialYearStartDay: number;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    currency: string;
  };
}

export interface CollectionTrendResponse {
  granularity: 'daily' | 'monthly' | 'yearly';
  timezone: string;
  series: Array<{
    period: string;
    grossCollected: number;
    refunded: number;
    netCollected: number;
    transactionCount: number;
    previousPeriodNet: number | null;
  }>;
  summary: {
    totalGross: number;
    totalRefunds: number;
    totalNet: number;
    totalTransactions: number;
    comparison: PeriodComparison | null;
  };
}

export interface AdvancedWardAnalytics {
  wardId: string;
  wardCode: string;
  wardName: string;
  zone: string;
  propertyCount: number;
  verifiedProperties: number;
  assessedAmount: number;
  grossCollected: number;
  refundedAmount: number;
  netCollected: number;
  outstandingAmount: number;
  collectionEfficiency: number;
}

export interface AdvancedPropertyDistribution {
  total: number;
  byPropertyType: Array<{ propertyType: PropertyType; count: number }>;
  byVerificationStatus: Array<{ status: VerificationStatus; count: number }>;
  byUsageCategory: Array<{ usageCategory: UsageCategory; count: number }>;
}

export interface PaymentStatusAnalytics {
  totalPayments: number;
  capturedCount: number;
  capturedAmount: number;
  pendingCount: number;
  pendingAmount: number;
  failedCount: number;
  failedAmount: number;
  refundedCount: number;
  refundedAmount: number;
  partiallyRefundedCount: number;
  partiallyRefundedAmount: number;
  byStatus: Array<{ status: string; count: number; amount: number }>;
  byMethod: Array<{ method: string; count: number; amount: number }>;
}

export interface AssessmentAnalytics {
  totalAssessments: number;
  cancelledAssessments: number;
  averageAssessmentAmount: number;
  totalPayable: number;
  totalPaid: number;
  totalOutstanding: number;
  byStatus: Array<{ status: AssessmentStatus; count: number; amount: number }>;
  trend: Array<{ period: string; count: number; assessedAmount: number }>;
}

export interface OutstandingAnalytics {
  totalOutstanding: number;
  propertiesWithDuesCount: number;
  assessmentsWithDuesCount: number;
  ageingRules: {
    bucket1MaxDays: number;
    bucket2MaxDays: number;
    bucket3MaxDays: number;
  };
  ageingBuckets: Array<{ key: string; label: string; count: number; amount: number }>;
  byWard: Array<{
    wardId: string;
    wardCode: string;
    wardName: string;
    outstandingAmount: number;
    propertiesWithDues: number;
  }>;
  topDefaulters: Array<{
    assessmentId: string;
    assessmentNumber: string;
    propertyNumber: string;
    citizenName: string;
    wardName: string;
    financialYear: string;
    dueDate: string;
    overdueDays: number;
    outstandingAmount: number;
  }>;
}

export interface ReportCatalogItem {
  id: ReportCategory;
  name: string;
  description: string;
  availableFilters: string[];
  supportedFormats: ReportOutputFormat[];
}

export interface ReportJob {
  id: string;
  report_type: ReportCategory;
  requested_by: string;
  requested_by_name?: string;
  requested_by_email?: string;
  filters: Record<string, unknown>;
  output_format: ReportOutputFormat;
  status: ReportJobStatus;
  file_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  record_count: number;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
  expires_at: string | null;
}
