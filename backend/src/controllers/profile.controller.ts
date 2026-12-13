import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { invalidateAuthCacheByUserId } from '../middleware/auth.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { profileRepository } from '../repositories/profile.repository.js';
import { BadRequestError, UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { getSafeExtension, hasValidMagicBytes } from '../utils/upload.js';

export const profileController = {
  async getMe(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const adminClient = getSupabaseAdminClient();
    const profile = req.user.profile;
    let avatarSignedUrl: string | null = null;
    if (profile.avatar_url) {
      const { data } = await adminClient.storage
        .from('property-documents')
        .createSignedUrl(profile.avatar_url, env.SIGNED_URL_TTL_SECONDS);
      avatarSignedUrl = data?.signedUrl ?? null;
    }

    sendSuccess(res, {
      message: 'Citizen profile retrieved',
      data: { profile, avatarSignedUrl },
    });
  },

  async updateMe(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const patch: {
      full_name?: string;
      phone?: string | null;
      address?: string | null;
      ward_id?: string | null;
    } = {};
    if (req.body.fullName !== undefined) patch.full_name = req.body.fullName;
    if (req.body.phone !== undefined) patch.phone = req.body.phone;
    if (req.body.address !== undefined) patch.address = req.body.address;
    if (req.body.wardId !== undefined) patch.ward_id = req.body.wardId;

    const updated = await profileRepository.updateOwn(getSupabaseAdminClient(), req.user.id, patch);
    invalidateAuthCacheByUserId(req.user.id);
    sendSuccess(res, {
      message: 'Profile updated successfully',
      data: { profile: updated },
    });
  },

  async uploadAvatar(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient) {
      throw new UnauthorizedError('Authentication required');
    }
    const file = req.file;
    if (!file) {
      throw new BadRequestError('An image file (JPG or PNG) is required', 'MISSING_FILE');
    }
    if (file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png') {
      throw new BadRequestError('Profile image must be a JPG or PNG file', 'INVALID_FILE_TYPE');
    }
    const ext = getSafeExtension(file.originalname, file.mimetype);
    if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestError('Invalid image signature', 'INVALID_FILE_SIGNATURE');
    }

    const storagePath = `avatars/${req.user.id}/${randomUUID()}${ext}`;
    const adminClient = getSupabaseAdminClient();
    const { error: uploadError } = await adminClient.storage
      .from('property-documents')
      .upload(storagePath, file.buffer, { contentType: file.mimetype, upsert: false });

    if (uploadError) {
      throw new BadRequestError('Failed to store profile image', 'STORAGE_UPLOAD_FAILED');
    }

    // The route has already authenticated the citizen. Complete the avatar
    // transaction with the server client so older deployments do not fail when
    // the authenticated role is missing profile UPDATE privileges.
    const updated = await profileRepository.updateOwn(adminClient, req.user.id, {
      avatar_url: storagePath,
    });
    invalidateAuthCacheByUserId(req.user.id);
    const { data: signed } = await adminClient.storage
      .from('property-documents')
      .createSignedUrl(storagePath, env.SIGNED_URL_TTL_SECONDS);

    sendSuccess(res, {
      message: 'Profile image updated successfully',
      data: { profile: updated, avatarSignedUrl: signed?.signedUrl ?? null },
    });
  },

  async listMyNotifications(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const unreadOnly = req.query.unreadOnly === 'true';

    const result = await notificationRepository.listForUser(getSupabaseAdminClient(), req.user.id, {
      page,
      limit,
      unreadOnly,
    });

    sendSuccess(res, {
      message: 'Notifications retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },
};
