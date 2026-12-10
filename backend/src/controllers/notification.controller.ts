import type { Request, Response } from 'express';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import type { NotificationCategory } from '../types/domain.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const notificationController = {
  async list(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient) {
      throw new UnauthorizedError('Authentication required');
    }
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const category = req.query.category
      ? (String(req.query.category) as NotificationCategory)
      : undefined;
    const unreadOnly = String(req.query.unreadOnly) === 'true';

    const result = await notificationRepository.listForUser(req.supabaseUserClient, req.user.id, {
      page,
      limit,
      category,
      unreadOnly,
    });
    sendSuccess(res, {
      message: 'Notifications retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async unreadCount(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient) {
      throw new UnauthorizedError('Authentication required');
    }
    const unreadCount = await notificationRepository.countUnread(
      req.supabaseUserClient,
      req.user.id,
    );
    sendSuccess(res, {
      message: 'Unread notifications count retrieved',
      data: { unreadCount },
    });
  },

  async markRead(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient) {
      throw new UnauthorizedError('Authentication required');
    }
    const notificationId = String(req.params.id);
    const updated = await notificationRepository.markRead(
      req.supabaseUserClient,
      notificationId,
      req.user.id,
    );
    sendSuccess(res, {
      message: 'Notification marked as read',
      data: { notification: updated },
    });
  },

  async markAllRead(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient) {
      throw new UnauthorizedError('Authentication required');
    }
    const updatedCount = await notificationRepository.markAllRead(
      req.supabaseUserClient,
      req.user.id,
    );
    sendSuccess(res, {
      message: 'All notifications marked as read',
      data: { updatedCount },
    });
  },

  async getPreferences(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const adminClient = getSupabaseAdminClient();
    const preferences = await notificationRepository.getPreferences(adminClient, req.user.id);
    sendSuccess(res, {
      message: 'Notification preferences retrieved',
      data: { preferences },
    });
  },

  async updatePreferences(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const adminClient = getSupabaseAdminClient();
    const preferences = await notificationRepository.upsertPreferences(
      adminClient,
      req.user.id,
      req.body,
    );
    sendSuccess(res, {
      message: 'Notification preferences saved',
      data: { preferences },
    });
  },
};
