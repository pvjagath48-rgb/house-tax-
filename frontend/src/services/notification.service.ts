import type {
  NotificationCategory,
  NotificationItem,
  NotificationPreferences,
  PaginationMeta,
} from '../types/portal';
import { apiRequest } from './api';

export const notificationService = {
  async list(
    page = 1,
    limit = 50,
    signal?: AbortSignal,
    filters?: { category?: NotificationCategory | ''; unreadOnly?: boolean },
  ) {
    const sp = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (filters?.category) sp.set('category', filters.category);
    if (filters?.unreadOnly) sp.set('unreadOnly', 'true');

    const res = await apiRequest<NotificationItem[], PaginationMeta>(
      `/notifications?${sp.toString()}`,
      { signal },
    );
    return { items: res.data, meta: res.meta };
  },

  async unreadCount(signal?: AbortSignal): Promise<number> {
    const res = await apiRequest<{ unreadCount?: number }>('/notifications/unread-count', {
      signal,
    });
    return Number(res.data?.unreadCount ?? 0);
  },

  async markRead(id: string): Promise<NotificationItem> {
    const res = await apiRequest<{ notification: NotificationItem }>(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
    return res.data.notification;
  },

  async markAllRead(): Promise<{ updatedCount: number }> {
    const res = await apiRequest<{ updatedCount: number }>('/notifications/read-all', {
      method: 'PATCH',
    });
    return res.data;
  },

  async getPreferences(signal?: AbortSignal): Promise<NotificationPreferences> {
    const res = await apiRequest<{ preferences: NotificationPreferences }>(
      '/notification-preferences',
      { signal },
    );
    return res.data.preferences;
  },

  async updatePreferences(
    patch: Partial<Omit<NotificationPreferences, 'user_id' | 'updated_at'>>,
  ): Promise<NotificationPreferences> {
    const res = await apiRequest<{ preferences: NotificationPreferences }>(
      '/notification-preferences',
      {
        method: 'PATCH',
        body: patch,
      },
    );
    return res.data.preferences;
  },
};
