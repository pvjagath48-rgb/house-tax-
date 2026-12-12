import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  PropertyType,
  TaxAssessmentItemRecord,
  TaxAssessmentRecord,
  TaxRuleRecord,
  UsageCategory,
} from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';
import { NotFoundError } from '../utils/errors.js';

export const taxRepository = {
  async listActiveRules(client: SupabaseClient): Promise<TaxRuleRecord[]> {
    const { data, error } = await client
      .from('tax_rules')
      .select('*')
      .eq('is_active', true)
      .order('effective_from', { ascending: false })
      .returns<TaxRuleRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to fetch active tax rules');
    return data ?? [];
  },

  async listAllRules(client: SupabaseClient): Promise<TaxRuleRecord[]> {
    const { data, error } = await client
      .from('tax_rules')
      .select('*')
      .order('created_at', { ascending: false })
      .returns<TaxRuleRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to fetch tax rules');
    return data ?? [];
  },

  async findRuleById(client: SupabaseClient, id: string): Promise<TaxRuleRecord | null> {
    const { data, error } = await client
      .from('tax_rules')
      .select('*')
      .eq('id', id)
      .maybeSingle<TaxRuleRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load tax rule');
    return data;
  },

  async findEffectiveRule(
    client: SupabaseClient,
    criteria: {
      wardId: string;
      propertyType: PropertyType;
      usageCategory: UsageCategory;
      onDate: string;
    },
  ): Promise<TaxRuleRecord | null> {
    const { data, error } = await client
      .from('tax_rules')
      .select('*')
      .eq('is_active', true)
      .eq('property_type', criteria.propertyType)
      .eq('usage_category', criteria.usageCategory)
      .lte('effective_from', criteria.onDate)
      .order('version', { ascending: false })
      .returns<TaxRuleRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to find matching tax rule');
    const candidates = (data ?? []).filter(
      (rule) => !rule.effective_to || rule.effective_to >= criteria.onDate,
    );

    const wardSpecific = candidates.find((rule) => rule.ward_id === criteria.wardId);
    if (wardSpecific) return wardSpecific;
    return candidates.find((rule) => rule.ward_id === null) ?? null;
  },

  async createRule(
    client: SupabaseClient,
    input: Omit<TaxRuleRecord, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<TaxRuleRecord> {
    const { data, error } = await client
      .from('tax_rules')
      .insert(input)
      .select('*')
      .single<TaxRuleRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to create tax rule');
    return data;
  },

  async updateRule(
    client: SupabaseClient,
    id: string,
    patch: Partial<TaxRuleRecord>,
  ): Promise<TaxRuleRecord> {
    const { data, error } = await client
      .from('tax_rules')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle<TaxRuleRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to update tax rule');
    if (!data) throw new NotFoundError('Tax rule not found');
    return data;
  },

  async findActiveAssessmentForYear(
    client: SupabaseClient,
    propertyId: string,
    financialYear: string,
  ): Promise<TaxAssessmentRecord | null> {
    const { data, error } = await client
      .from('tax_assessments')
      .select('*')
      .eq('property_id', propertyId)
      .eq('financial_year', financialYear)
      .neq('status', 'cancelled')
      .maybeSingle<TaxAssessmentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to check existing assessments');
    return data;
  },

  async createAssessmentWithItems(
    client: SupabaseClient,
    assessment: Omit<TaxAssessmentRecord, 'id' | 'created_at' | 'updated_at'>,
    items: Array<Omit<TaxAssessmentItemRecord, 'id' | 'assessment_id' | 'created_at'>>,
  ): Promise<{ assessment: TaxAssessmentRecord; items: TaxAssessmentItemRecord[] }> {
    const { data: created, error } = await client
      .from('tax_assessments')
      .insert(assessment)
      .select('*')
      .single<TaxAssessmentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to create tax assessment');

    const itemRows = items.map((item) => ({ ...item, assessment_id: created.id }));
    const { data: createdItems, error: itemsError } = await client
      .from('tax_assessment_items')
      .insert(itemRows)
      .select('*')
      .returns<TaxAssessmentItemRecord[]>();

    if (itemsError) throw mapDatabaseError(itemsError, 'Failed to save assessment line items');
    return { assessment: created, items: createdItems ?? [] };
  },

  async listAssessmentsForOwner(
    client: SupabaseClient,
    ownerId: string,
    params: { page: number; limit: number },
  ): Promise<{ items: TaxAssessmentRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    const { data, error, count } = await client
      .from('tax_assessments')
      .select('*', { count: 'exact' })
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false })
      .range(from, to)
      .returns<TaxAssessmentRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to load assessments');
    return { items: data ?? [], total: count ?? 0 };
  },

  async listAllAssessments(
    client: SupabaseClient,
    params: {
      page: number;
      limit: number;
      search?: string;
      status?: string;
      financialYear?: string;
    },
  ): Promise<{ items: TaxAssessmentRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    let query = client
      .from('tax_assessments')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (params.status) {
      query = query.eq('status', params.status);
    }
    if (params.financialYear) {
      query = query.eq('financial_year', params.financialYear);
    }
    if (params.search) {
      const sanitized = params.search.replace(/[,()%]/g, '').trim();
      if (sanitized) {
        const term = `%${sanitized}%`;
        query = query.ilike('assessment_number', term);
      }
    }

    const { data, error, count } = await query.returns<TaxAssessmentRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to list assessments');
    return { items: data ?? [], total: count ?? 0 };
  },

  async findAssessmentById(
    client: SupabaseClient,
    id: string,
  ): Promise<{ assessment: TaxAssessmentRecord; items: TaxAssessmentItemRecord[] } | null> {
    const { data: assessment, error } = await client
      .from('tax_assessments')
      .select('*')
      .eq('id', id)
      .maybeSingle<TaxAssessmentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load tax assessment');
    if (!assessment) return null;

    const { data: items, error: itemsError } = await client
      .from('tax_assessment_items')
      .select('*')
      .eq('assessment_id', id)
      .order('created_at', { ascending: true })
      .returns<TaxAssessmentItemRecord[]>();

    if (itemsError) throw mapDatabaseError(itemsError, 'Failed to load assessment items');
    return { assessment, items: items ?? [] };
  },
};
