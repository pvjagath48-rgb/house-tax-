import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  PaymentRecord,
  PaymentRefundRecord,
  ProfileRecord,
  PropertyRecord,
  TaxAssessmentRecord,
  WardRecord,
} from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';

export interface AnalyticsDataset {
  wards: WardRecord[];
  citizens: Array<
    Pick<ProfileRecord, 'id' | 'full_name' | 'email' | 'phone' | 'ward_id' | 'is_active' | 'created_at'>
  >;
  properties: Array<
    Pick<
      PropertyRecord,
      | 'id'
      | 'property_number'
      | 'owner_id'
      | 'ward_id'
      | 'address_line'
      | 'city'
      | 'property_type'
      | 'usage_category'
      | 'built_up_area_sqft'
      | 'land_area_sqft'
      | 'verification_status'
      | 'created_at'
    >
  >;
  assessments: Array<
    Pick<
      TaxAssessmentRecord,
      | 'id'
      | 'assessment_number'
      | 'property_id'
      | 'owner_id'
      | 'financial_year'
      | 'taxable_value'
      | 'base_tax'
      | 'rebate_amount'
      | 'penalty_amount'
      | 'total_payable'
      | 'amount_paid'
      | 'outstanding_amount'
      | 'due_date'
      | 'status'
      | 'created_at'
    >
  >;
  payments: Array<
    Pick<
      PaymentRecord,
      | 'id'
      | 'assessment_id'
      | 'citizen_id'
      | 'provider'
      | 'is_simulated'
      | 'gateway_order_id'
      | 'gateway_payment_id'
      | 'amount'
      | 'refunded_amount'
      | 'currency'
      | 'status'
      | 'payment_method'
      | 'verified_at'
      | 'created_at'
      | 'updated_at'
    >
  >;
  refunds: PaymentRefundRecord[];
}

export const analyticsRepository = {
  async countCitizens(client: SupabaseClient): Promise<number> {
    const { count, error } = await client
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'citizen');
    if (error) throw mapDatabaseError(error, 'Failed to count citizens');
    return count ?? 0;
  },

  async listActivePropertiesSummary(
    client: SupabaseClient,
    dateRange?: { from?: string; to?: string },
  ): Promise<
    Array<
      Pick<
        PropertyRecord,
        'id' | 'ward_id' | 'property_type' | 'verification_status' | 'created_at'
      >
    >
  > {
    let query = client
      .from('properties')
      .select('id, ward_id, property_type, verification_status, created_at')
      .eq('is_archived', false);

    if (dateRange?.from) query = query.gte('created_at', `${dateRange.from}T00:00:00.000Z`);
    if (dateRange?.to) query = query.lte('created_at', `${dateRange.to}T23:59:59.999Z`);

    const { data, error } =
      await query.returns<
        Array<
          Pick<
            PropertyRecord,
            'id' | 'ward_id' | 'property_type' | 'verification_status' | 'created_at'
          >
        >
      >();
    if (error) throw mapDatabaseError(error, 'Failed to load property summaries');
    return data ?? [];
  },

  async listAssessmentsSummary(
    client: SupabaseClient,
    dateRange?: { from?: string; to?: string },
  ): Promise<
    Array<
      Pick<
        TaxAssessmentRecord,
        | 'id'
        | 'property_id'
        | 'total_payable'
        | 'amount_paid'
        | 'outstanding_amount'
        | 'status'
        | 'created_at'
      >
    >
  > {
    let query = client
      .from('tax_assessments')
      .select('id, property_id, total_payable, amount_paid, outstanding_amount, status, created_at')
      .neq('status', 'cancelled');

    if (dateRange?.from) query = query.gte('created_at', `${dateRange.from}T00:00:00.000Z`);
    if (dateRange?.to) query = query.lte('created_at', `${dateRange.to}T23:59:59.999Z`);

    const { data, error } =
      await query.returns<
        Array<
          Pick<
            TaxAssessmentRecord,
            | 'id'
            | 'property_id'
            | 'total_payable'
            | 'amount_paid'
            | 'outstanding_amount'
            | 'status'
            | 'created_at'
          >
        >
      >();
    if (error) throw mapDatabaseError(error, 'Failed to load assessment summaries');
    return data ?? [];
  },

  async listVerifiedPayments(
    client: SupabaseClient,
    dateRange?: { from?: string; to?: string },
  ): Promise<Array<Pick<PaymentRecord, 'id' | 'amount' | 'verified_at' | 'is_simulated'>>> {
    let query = client
      .from('payments')
      .select('id, amount, verified_at, is_simulated')
      .eq('status', 'verified');

    if (dateRange?.from) query = query.gte('verified_at', `${dateRange.from}T00:00:00.000Z`);
    if (dateRange?.to) query = query.lte('verified_at', `${dateRange.to}T23:59:59.999Z`);

    const { data, error } =
      await query.returns<
        Array<Pick<PaymentRecord, 'id' | 'amount' | 'verified_at' | 'is_simulated'>>
      >();
    if (error) throw mapDatabaseError(error, 'Failed to load verified payments');
    return data ?? [];
  },

  async listWards(client: SupabaseClient): Promise<WardRecord[]> {
    const { data, error } = await client
      .from('wards')
      .select('*')
      .order('code', { ascending: true })
      .returns<WardRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to load wards');
    return data ?? [];
  },

  async loadAnalyticsDataset(
    client: SupabaseClient,
    dbFilters?: {
      wardId?: string;
      propertyType?: string;
      financialYear?: string;
    },
  ): Promise<AnalyticsDataset> {
    let propQuery = client
      .from('properties')
      .select(
        'id, property_number, owner_id, ward_id, address_line, city, property_type, usage_category, built_up_area_sqft, land_area_sqft, verification_status, created_at',
      )
      .eq('is_archived', false);

    if (dbFilters?.wardId) propQuery = propQuery.eq('ward_id', dbFilters.wardId);
    if (dbFilters?.propertyType) propQuery = propQuery.eq('property_type', dbFilters.propertyType);

    let assessQuery = client
      .from('tax_assessments')
      .select(
        'id, assessment_number, property_id, owner_id, financial_year, taxable_value, base_tax, rebate_amount, penalty_amount, total_payable, amount_paid, outstanding_amount, due_date, status, created_at',
      );
    if (dbFilters?.financialYear) {
      assessQuery = assessQuery.eq('financial_year', dbFilters.financialYear);
    }

    const [wardsRes, citizensRes, propsRes, assessRes, paymentsRes, refundsRes] = await Promise.all([
      client.from('wards').select('*').order('code', { ascending: true }).returns<WardRecord[]>(),
      client
        .from('profiles')
        .select('id, full_name, email, phone, ward_id, is_active, created_at')
        .eq('role', 'citizen')
        .returns<AnalyticsDataset['citizens']>(),
      propQuery.returns<AnalyticsDataset['properties']>(),
      assessQuery.returns<AnalyticsDataset['assessments']>(),
      client
        .from('payments')
        .select(
          'id, assessment_id, citizen_id, provider, is_simulated, gateway_order_id, gateway_payment_id, amount, refunded_amount, currency, status, payment_method, verified_at, created_at, updated_at',
        )
        .returns<AnalyticsDataset['payments']>(),
      client.from('payment_refunds').select('*').returns<PaymentRefundRecord[]>(),
    ]);

    if (wardsRes.error) throw mapDatabaseError(wardsRes.error, 'Failed to load wards');
    if (citizensRes.error) throw mapDatabaseError(citizensRes.error, 'Failed to load citizens');
    if (propsRes.error) throw mapDatabaseError(propsRes.error, 'Failed to load properties');
    if (assessRes.error) throw mapDatabaseError(assessRes.error, 'Failed to load assessments');
    if (paymentsRes.error) throw mapDatabaseError(paymentsRes.error, 'Failed to load payments');
    if (refundsRes.error) throw mapDatabaseError(refundsRes.error, 'Failed to load payment refunds');

    return {
      wards: wardsRes.data ?? [],
      citizens: citizensRes.data ?? [],
      properties: propsRes.data ?? [],
      assessments: assessRes.data ?? [],
      payments: paymentsRes.data ?? [],
      refunds: refundsRes.data ?? [],
    };
  },
};
