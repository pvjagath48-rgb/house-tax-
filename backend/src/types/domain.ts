export type UserRole = 'citizen' | 'admin' | 'super_admin';

export type PropertyType =
  'residential' | 'commercial' | 'industrial' | 'mixed_use' | 'vacant_land';

export type UsageCategory = 'self_occupied' | 'rented' | 'commercial' | 'institutional';

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export type CalculationMethod = 'area_rate' | 'fixed_flat' | 'hybrid';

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

export type RefundStatus = 'pending' | 'processed' | 'failed';

export type ReportJobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export type ReportOutputFormat = 'csv' | 'xlsx' | 'pdf' | 'json';

export type DocumentType =
  'ownership_deed' | 'tax_history' | 'building_plan' | 'identity_proof' | 'other';

export interface ProfileRecord {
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

export interface WardRecord {
  id: string;
  code: string;
  name: string;
  zone: string;
  is_active: boolean;
}

export interface PropertyRecord {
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

export interface PropertyDocumentRecord {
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

export interface TaxRuleRecord {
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

export interface TaxAssessmentRecord {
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

export interface TaxAssessmentItemRecord {
  id: string;
  assessment_id: string;
  item_code: string;
  label: string;
  amount: number;
  item_type: 'charge' | 'rebate' | 'penalty';
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  assessment_id: string;
  citizen_id: string;
  idempotency_key: string;
  provider: 'razorpay' | 'simulated' | 'upi_qr';
  gateway_mode?: 'test' | 'live' | 'simulated';
  is_simulated: boolean;
  gateway_order_id: string;
  gateway_payment_id: string | null;
  gateway_signature: string | null;
  amount: number;
  refunded_amount?: number;
  currency: string;
  status: PaymentStatus;
  payment_method: string | null;
  failure_reason: string | null;
  rejection_reason?: string | null;
  verified_at: string | null;
  webhook_verified_at?: string | null;
  transaction_reference?: string | null;
  payment_date?: string | null;
  payment_remarks?: string | null;
  proof_file_path?: string | null;
  submitted_at?: string | null;
  rejected_at?: string | null;
  rejected_by?: string | null;
  verified_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentRefundRecord {
  id: string;
  payment_id: string;
  assessment_id: string;
  amount: number;
  status: RefundStatus;
  refund_reference: string | null;
  reason: string | null;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportJobRecord {
  id: string;
  report_type: string;
  requested_by: string;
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

export interface PaymentWebhookEventRecord {
  id: string;
  event_id: string;
  event_type: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  payload: Record<string, unknown>;
  processed_at: string;
}

export interface ReceiptRecord {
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

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: string;
  category?: NotificationCategory;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  dedupe_key?: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export type NotificationCategory =
  'account' | 'property' | 'assessment' | 'payment' | 'reminder' | 'system';

export type DeliveryStatus = 'queued' | 'sent' | 'failed' | 'retrying' | 'permanently_failed';

export interface NotificationDeliveryRecord {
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
  dedupe_key: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  sent_at: string | null;
}

export interface NotificationPreferencesRecord {
  user_id: string;
  email_property_updates: boolean;
  email_assessment_updates: boolean;
  email_payment_updates: boolean;
  email_tax_reminders: boolean;
  email_announcements: boolean;
  in_app_enabled: boolean;
  updated_at: string;
}

export interface JobLockRecord {
  job_name: string;
  locked_by: string;
  locked_until: string;
  last_run_at: string | null;
  last_status: string | null;
  last_summary: Record<string, unknown>;
}

export interface AdminActivityLogRecord {
  id: string;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  profile: ProfileRecord;
  accessToken: string;
}
