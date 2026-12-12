import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProfileRecord } from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';
import { NotFoundError } from '../utils/errors.js';

export const profileRepository = {
  async findById(client: SupabaseClient, id: string): Promise<ProfileRecord | null> {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle<ProfileRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load user profile');
    return data;
  },

  async updateOwn(
    client: SupabaseClient,
    id: string,
    patch: {
      full_name?: string;
      phone?: string | null;
      address?: string | null;
      ward_id?: string | null;
      avatar_url?: string | null;
    },
  ): Promise<ProfileRecord> {
    const { data, error } = await client
      .from('profiles')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single<ProfileRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to update profile');
    if (!data) throw new NotFoundError('Profile not found');
    return data;
  },

  async listCitizens(
    client: SupabaseClient,
    params: { page: number; limit: number; search?: string; wardId?: string; isActive?: boolean },
  ): Promise<{ items: ProfileRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    let query = client
      .from('profiles')
      .select('*', { count: 'exact' })
      .eq('role', 'citizen')
      .order('created_at', { ascending: false })
      .range(from, to);

    if (params.wardId) {
      query = query.eq('ward_id', params.wardId);
    }
    if (params.isActive !== undefined) {
      query = query.eq('is_active', params.isActive);
    }
    if (params.search) {
      const sanitized = params.search.replace(/[,()]/g, ' ').trim();
      if (sanitized) {
        const term = `%${sanitized}%`;
        query = query.or(`full_name.ilike.${term},email.ilike.${term},phone.ilike.${term}`);
      }
    }

    const { data, error, count } = await query.returns<ProfileRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to list citizens');

    return { items: data ?? [], total: count ?? 0 };
  },
};
