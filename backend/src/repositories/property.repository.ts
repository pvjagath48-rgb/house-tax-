import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  PropertyDocumentRecord,
  PropertyRecord,
  PropertyType,
  VerificationStatus,
} from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';
import { NotFoundError } from '../utils/errors.js';

export const propertyRepository = {
  async create(
    client: SupabaseClient,
    input: Omit<
      PropertyRecord,
      | 'id'
      | 'verification_status'
      | 'rejection_reason'
      | 'verified_by'
      | 'verified_at'
      | 'is_archived'
      | 'created_at'
      | 'updated_at'
    >,
  ): Promise<PropertyRecord> {
    const { data, error } = await client
      .from('properties')
      .insert({
        ...input,
        verification_status: 'pending',
        is_archived: false,
      })
      .select('*')
      .single<PropertyRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to register property');
    return data;
  },

  async findById(client: SupabaseClient, id: string): Promise<PropertyRecord | null> {
    const { data, error } = await client
      .from('properties')
      .select('*')
      .eq('id', id)
      .maybeSingle<PropertyRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load property');
    return data;
  },

  async listByOwner(
    client: SupabaseClient,
    ownerId: string,
    params: { page: number; limit: number },
  ): Promise<{ items: PropertyRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    const { data, error, count } = await client
      .from('properties')
      .select('*', { count: 'exact' })
      .eq('owner_id', ownerId)
      .eq('is_archived', false)
      .order('created_at', { ascending: false })
      .range(from, to)
      .returns<PropertyRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to load properties');
    return { items: data ?? [], total: count ?? 0 };
  },

  async listAdmin(
    client: SupabaseClient,
    params: {
      page: number;
      limit: number;
      search?: string;
      wardId?: string;
      propertyType?: PropertyType;
      verificationStatus?: VerificationStatus;
    },
  ): Promise<{ items: PropertyRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    let query = client
      .from('properties')
      .select('*', { count: 'exact' })
      .eq('is_archived', false)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (params.wardId) query = query.eq('ward_id', params.wardId);
    if (params.propertyType) query = query.eq('property_type', params.propertyType);
    if (params.verificationStatus)
      query = query.eq('verification_status', params.verificationStatus);
    if (params.search) {
      const sanitized = params.search.replace(/[,()]/g, ' ').trim();
      if (sanitized) {
        const term = `%${sanitized}%`;
        query = query.or(
          `property_number.ilike.${term},address_line.ilike.${term},city.ilike.${term}`,
        );
      }
    }

    const { data, error, count } = await query.returns<PropertyRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to list properties');
    return { items: data ?? [], total: count ?? 0 };
  },

  async updateById(
    client: SupabaseClient,
    id: string,
    patch: Partial<PropertyRecord>,
  ): Promise<PropertyRecord> {
    const { data, error } = await client
      .from('properties')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle<PropertyRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to update property');
    if (!data) throw new NotFoundError('Property not found');
    return data;
  },

  async hasAssessments(client: SupabaseClient, propertyId: string): Promise<boolean> {
    const { count, error } = await client
      .from('tax_assessments')
      .select('id', { count: 'exact', head: true })
      .eq('property_id', propertyId);

    if (error) throw mapDatabaseError(error, 'Failed to verify property assessment references');
    return (count ?? 0) > 0;
  },

  async listDocuments(
    client: SupabaseClient,
    propertyId: string,
  ): Promise<PropertyDocumentRecord[]> {
    const { data, error } = await client
      .from('property_documents')
      .select('*')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: false })
      .returns<PropertyDocumentRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to load property documents');
    return data ?? [];
  },
};
