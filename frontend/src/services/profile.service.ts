import type { UserProfile, Ward } from '../types/portal';
import { apiRequest } from './api';

export interface ProfilePayload {
  profile: UserProfile;
  avatarSignedUrl?: string | null;
}

export const profileService = {
  async getMe(signal?: AbortSignal): Promise<ProfilePayload> {
    const res = await apiRequest<ProfilePayload>('/profiles/me', { signal });
    return res.data;
  },

  async updateMe(input: {
    fullName?: string;
    phone?: string | null;
    address?: string | null;
    wardId?: string | null;
  }): Promise<UserProfile> {
    const res = await apiRequest<{ profile: UserProfile }>('/profiles/me', {
      method: 'PATCH',
      body: input,
    });
    return res.data.profile;
  },

  async uploadAvatar(file: File): Promise<ProfilePayload> {
    const form = new FormData();
    form.append('file', file);
    const res = await apiRequest<ProfilePayload>('/profiles/me/avatar', {
      method: 'POST',
      body: form,
    });
    return res.data;
  },

  async listWards(signal?: AbortSignal): Promise<Ward[]> {
    const res = await apiRequest<Ward[]>('/public/wards', { auth: false, signal });
    return res.data;
  },
};
