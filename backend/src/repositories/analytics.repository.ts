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

const ANALYTICS_PAGE_SIZE = 1_000;

async function loadAllPages<T>(
  loadPage: (from: number, to: number) => Promise<{ data: T[] | null; error: unknown }>,
  fallbackMessage: string,
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await loadPage(from, from + ANALYTICS_PAGE_SIZE - 1);
    if (error) throw mapDatabaseError(error, fallbackMessage);

    const page = data ?? [];
    rows.push(...page);
    if (page.length < ANALYTICS_PAGE_SIZE) return rows;
    from += ANALYTICS_PAGE_SIZE;
  }
}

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

    return loadAllPages(
      async (from, to) => query.range(from, to).returns<
        Array<Pick<PropertyRecord, 'id' | 'ward_id' | 'property_type' | 'verification_status' | 'created_at'>>
      >(),
      'Failed to load property summaries',
    );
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

    return loadAllPages(
      async (from, to) => query.range(from, to).returns<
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
      >(),
      'Failed to load assessment summaries',
    );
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

    return loadAllPages(
      async (from, to) =>
        query
          .range(from, to)
          .returns<Array<Pick<PaymentRecord, 'id' | 'amount' | 'verified_at' | 'is_simulated'>>>(),
      'Failed to load verified payments',
    );
  },

  async listWards(client: SupabaseClient): Promise<WardRecord[]> {
    return loadAllPages(
      async (from, to) =>
        client
          .from('wards')
          .select('*')
          .order('code', { ascending: true })
          .range(from, to)
          .returns<WardRecord[]>(),
      'Failed to load wards',
    );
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

    const [wards, citizens, properties, assessments, payments, refunds] = await Promise.all([
      loadAllPages(
        async (from, to) =>
          client
            .from('wards')
            .select('*')
            .order('code', { ascending: true })
            .range(from, to)
            .returns<WardRecord[]>(),
        'Failed to load wards',
      ),
      loadAllPages(
        async (from, to) =>
          client
            .from('profiles')
            .select('id, full_name, email, phone, ward_id, is_active, created_at')
            .eq('role', 'citizen')
            .range(from, to)
            .returns<AnalyticsDataset['citizens']>(),
        'Failed to load citizens',
      ),
      loadAllPages(
        async (from, to) => propQuery.range(from, to).returns<AnalyticsDataset['properties']>(),
        'Failed to load properties',
      ),
      loadAllPages(
        async (from, to) => assessQuery.range(from, to).returns<AnalyticsDataset['assessments']>(),
        'Failed to load assessments',
      ),
      loadAllPages(
        async (from, to) =>
          client
            .from('payments')
            .select(
              'id, assessment_id, citizen_id, provider, is_simulated, gateway_order_id, gateway_payment_id, amount, refunded_amount, currency, status, payment_method, verified_at, created_at, updated_at',
            )
            .range(from, to)
            .returns<AnalyticsDataset['payments']>(),
        'Failed to load payments',
      ),
      loadAllPages(
        async (from, to) =>
          client
            .from('payment_refunds')
            .select('*')
            .range(from, to)
            .returns<PaymentRefundRecord[]>(),
        'Failed to load payment refunds',
      ),
    ]);

    return {
      wards,
      citizens,
      properties,
      assessments,
      payments,
      refunds,
    };
  },
};
