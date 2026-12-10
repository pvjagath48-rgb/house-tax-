import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  DeliveryStatus,
  JobLockRecord,
  NotificationCategory,
  NotificationDeliveryRecord,
  NotificationPreferencesRecord,
  NotificationRecord,
} from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';
import { NotFoundError } from '../utils/errors.js';

export const DEFAULT_NOTIFICATION_PREFERENCES: Omit<
  NotificationPreferencesRecord,
  'user_id' | 'updated_at'
> = {
  email_property_updates: true,
  email_assessment_updates: true,
  email_payment_updates: true,
  email_tax_reminders: true,
  email_announcements: true,
  in_app_enabled: true,
};

export const notificationRepository = {
  async create(
    client: SupabaseClient,
    input: {
      user_id: string;
      type: string;
      category?: NotificationCategory;
      title: string;
      message: string;
      entity_type?: string | null;
      entity_id?: string | null;
      dedupe_key?: string | null;
    },
  ): Promise<NotificationRecord> {
    if (input.dedupe_key) {
      const { data: existing } = await client
        .from('notifications')
        .select('*')
        .eq('dedupe_key', input.dedupe_key)
        .maybeSingle<NotificationRecord>();
      if (existing) return existing;
    }

    const { data, error } = await client
      .from('notifications')
      .insert({
        user_id: input.user_id,
        type: input.type,
        category: input.category ?? 'system',
        title: input.title,
        message: input.message,
        entity_type: input.entity_type ?? null,
        entity_id: input.entity_id ?? null,
        dedupe_key: input.dedupe_key ?? null,
        is_read: false,
      })
      .select('*')
      .single<NotificationRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to create notification');
    return data;
  },

  async listForUser(
    client: SupabaseClient,
    userId: string,
    params: {
      page: number;
      limit: number;
      unreadOnly?: boolean;
      category?: NotificationCategory;
    },
  ): Promise<{ items: NotificationRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    let query = client
      .from('notifications')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (params.unreadOnly) {
      query = query.eq('is_read', false);
    }
    if (params.category) {
      query = query.eq('category', params.category);
    }

    const { data, error, count } = await query.returns<NotificationRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to load notifications');

    return { items: data ?? [], total: count ?? 0 };
  },

  async countUnread(client: SupabaseClient, userId: string): Promise<number> {
    const { data, error, count } = await client
      .from('notifications')
      .select('id', { count: 'exact' })
      .eq('user_id', userId)
      .eq('is_read', false);

    if (error) throw mapDatabaseError(error, 'Failed to count unread notifications');
    return count ?? data?.length ?? 0;
  },

  async markRead(
    client: SupabaseClient,
    notificationId: string,
    userId: string,
  ): Promise<NotificationRecord> {
    const { data, error } = await client
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle<NotificationRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to mark notification as read');
    if (!data) throw new NotFoundError('Notification not found');
    return data;
  },

  async markAllRead(client: SupabaseClient, userId: string): Promise<number> {
    const { data, error } = await client
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('is_read', false)
      .select('id');

    if (error) throw mapDatabaseError(error, 'Failed to mark notifications as read');
    return data?.length ?? 0;
  },

  async getPreferences(
    client: SupabaseClient,
    userId: string,
  ): Promise<NotificationPreferencesRecord> {
    const { data, error } = await client
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle<NotificationPreferencesRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load notification preferences');
    if (data) return data;

    return {
      user_id: userId,
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      updated_at: new Date().toISOString(),
    };
  },

  async upsertPreferences(
    client: SupabaseClient,
    userId: string,
    patch: Partial<Omit<NotificationPreferencesRecord, 'user_id' | 'updated_at'>>,
  ): Promise<NotificationPreferencesRecord> {
    const current = await this.getPreferences(client, userId);
    const merged: NotificationPreferencesRecord = {
      user_id: userId,
      email_property_updates: patch.email_property_updates ?? current.email_property_updates,
      email_assessment_updates: patch.email_assessment_updates ?? current.email_assessment_updates,
      email_payment_updates: patch.email_payment_updates ?? current.email_payment_updates,
      email_tax_reminders: patch.email_tax_reminders ?? current.email_tax_reminders,
      email_announcements: patch.email_announcements ?? current.email_announcements,
      in_app_enabled: patch.in_app_enabled ?? current.in_app_enabled,
      updated_at: new Date().toISOString(),
    };

    const { error } = await client.from('notification_preferences').upsert(merged);
    if (error) throw mapDatabaseError(error, 'Failed to save notification preferences');
    return merged;
  },

  async findDeliveryByDedupeKey(
    client: SupabaseClient,
    dedupeKey: string,
  ): Promise<NotificationDeliveryRecord | null> {
    const { data, error } = await client
      .from('notification_deliveries')
      .select('*')
      .eq('dedupe_key', dedupeKey)
      .maybeSingle<NotificationDeliveryRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to inspect delivery deduplication key');
    return data;
  },

  async findDeliveryById(
    client: SupabaseClient,
    deliveryId: string,
  ): Promise<NotificationDeliveryRecord | null> {
    const { data, error } = await client
      .from('notification_deliveries')
      .select('*')
      .eq('id', deliveryId)
      .maybeSingle<NotificationDeliveryRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load communication record');
    return data;
  },

  async createDelivery(
    client: SupabaseClient,
    input: {
      notification_id?: string | null;
      user_id: string;
      channel: 'email' | 'in_app';
      category: NotificationCategory;
      recipient_email: string;
      template_name: string;
      subject: string;
      delivery_status: DeliveryStatus;
      provider: string;
      max_retries?: number;
      dedupe_key?: string | null;
      payload?: Record<string, unknown>;
    },
  ): Promise<NotificationDeliveryRecord> {
    const { data, error } = await client
      .from('notification_deliveries')
      .insert({
        notification_id: input.notification_id ?? null,
        user_id: input.user_id,
        channel: input.channel,
        category: input.category,
        recipient_email: input.recipient_email,
        template_name: input.template_name,
        subject: input.subject,
        delivery_status: input.delivery_status,
        provider: input.provider,
        provider_reference: null,
        retry_count: 0,
        max_retries: input.max_retries ?? 3,
        next_retry_at: null,
        error_category: null,
        error_message: null,
        dedupe_key: input.dedupe_key ?? null,
        payload: input.payload ?? {},
        sent_at: null,
      })
      .select('*')
      .single<NotificationDeliveryRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to create communication delivery record');
    return data;
  },

  async updateDelivery(
    client: SupabaseClient,
    deliveryId: string,
    patch: Partial<
      Pick<
        NotificationDeliveryRecord,
        | 'delivery_status'
        | 'provider'
        | 'provider_reference'
        | 'retry_count'
        | 'next_retry_at'
        | 'error_category'
        | 'error_message'
        | 'sent_at'
      >
    >,
  ): Promise<NotificationDeliveryRecord> {
    const { data, error } = await client
      .from('notification_deliveries')
      .update(patch)
      .eq('id', deliveryId)
      .select('*')
      .single<NotificationDeliveryRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to update delivery status');
    return data;
  },

  async listDeliveries(
    client: SupabaseClient,
    params: {
      page: number;
      limit: number;
      category?: NotificationCategory;
      status?: DeliveryStatus;
      search?: string;
      from?: string;
      to?: string;
    },
  ): Promise<{ items: NotificationDeliveryRecord[]; total: number }> {
    let query = client
      .from('notification_deliveries')
      .select('*')
      .order('created_at', { ascending: false });

    if (params.category) query = query.eq('category', params.category);
    if (params.status) query = query.eq('delivery_status', params.status);
    if (params.from) query = query.gte('created_at', `${params.from}T00:00:00.000Z`);
    if (params.to) query = query.lte('created_at', `${params.to}T23:59:59.999Z`);

    const { data, error } = await query.returns<NotificationDeliveryRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to query delivery records');

    let items = data ?? [];
    if (params.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (d) =>
          d.subject.toLowerCase().includes(q) ||
          d.template_name.toLowerCase().includes(q) ||
          d.recipient_email.toLowerCase().includes(q),
      );
    }

    const start = (params.page - 1) * params.limit;
    return {
      items: items.slice(start, start + params.limit),
      total: items.length,
    };
  },

  async listRetryEligibleDeliveries(
    client: SupabaseClient,
    nowIso: string,
  ): Promise<NotificationDeliveryRecord[]> {
    const { data, error } = await client
      .from('notification_deliveries')
      .select('*')
      .in('delivery_status', ['retrying', 'failed'])
      .lte('next_retry_at', nowIso)
      .returns<NotificationDeliveryRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to load retryable deliveries');
    return (data ?? []).filter((d) => d.retry_count < d.max_retries);
  },

  async cleanupOldReadNotifications(client: SupabaseClient, cutoffIso: string): Promise<number> {
    const { data, error } = await client
      .from('notifications')
      .delete()
      .eq('is_read', true)
      .lt('created_at', cutoffIso)
      .select('id');

    if (error) throw mapDatabaseError(error, 'Failed to cleanup expired notifications');
    return data?.length ?? 0;
  },

  async acquireJobLock(
    client: SupabaseClient,
    jobName: string,
    instanceId: string,
    ttlMs = 300_000,
  ): Promise<boolean> {
    const now = Date.now();
    const { data: existing } = await client
      .from('job_locks')
      .select('*')
      .eq('job_name', jobName)
      .maybeSingle<JobLockRecord>();

    if (existing && new Date(existing.locked_until).getTime() > now) {
      return false;
    }

    const lockedUntil = new Date(now + ttlMs).toISOString();
    const { error } = await client.from('job_locks').upsert({
      job_name: jobName,
      locked_by: instanceId,
      locked_until: lockedUntil,
      last_run_at: new Date(now).toISOString(),
      last_status: 'running',
      last_summary: existing?.last_summary ?? {},
    });

    if (error) throw mapDatabaseError(error, 'Failed to acquire distributed job lock');
    return true;
  },

  async releaseJobLock(
    client: SupabaseClient,
    jobName: string,
    status: 'completed' | 'failed',
    summary: Record<string, unknown>,
  ): Promise<void> {
    await client
      .from('job_locks')
      .update({
        locked_until: new Date(0).toISOString(),
        last_status: status,
        last_summary: summary,
      })
      .eq('job_name', jobName);
  },
};
