import type { SupabaseClient } from '@supabase/supabase-js';
import type { AdminActivityLogRecord } from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';

export const auditRepository = {
  async record(
    client: SupabaseClient,
    input: {
      actorId: string;
      action: string;
      entityType: string;
      entityId: string;
      details?: Record<string, unknown>;
      ipAddress?: string | null;
    },
  ): Promise<void> {
    const { error } = await client.from('admin_activity_logs').insert({
      actor_id: input.actorId,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId,
      details: input.details ?? {},
      ip_address: input.ipAddress ?? null,
    });

    if (error) throw mapDatabaseError(error, 'Failed to record administrative activity log');
  },

  async listRecent(
    client: SupabaseClient,
    params: {
      page: number;
      limit: number;
      action?: string;
      actorId?: string;
      search?: string;
      from?: string;
      to?: string;
    },
  ): Promise<{ items: AdminActivityLogRecord[]; total: number }> {
    let query = client
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false });

    if (params.action) query = query.eq('action', params.action);
    if (params.actorId) query = query.eq('actor_id', params.actorId);
    if (params.from) query = query.gte('created_at', `${params.from}T00:00:00.000Z`);
    if (params.to) query = query.lte('created_at', `${params.to}T23:59:59.999Z`);

    const { data, error } = await query.returns<AdminActivityLogRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to load activity logs');

    let rows = data ?? [];
    if (params.search) {
      const q = params.search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.action.toLowerCase().includes(q) ||
          r.entity_type.toLowerCase().includes(q) ||
          r.entity_id.toLowerCase().includes(q) ||
          JSON.stringify(r.details).toLowerCase().includes(q),
      );
    }

    const start = (params.page - 1) * params.limit;
    return {
      items: rows.slice(start, start + params.limit),
      total: rows.length,
    };
  },
};
