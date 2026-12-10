import type { AuthSession, UserProfile } from '../types/portal';
import { apiRequest, setStoredSession } from './api';

export interface RegisterInput {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  password: string;
  confirmPassword: string;
}

export interface RegisterResponse {
  user: {
    id: string;
    email: string;
    role: 'citizen';
    emailConfirmed: boolean;
  };
  session: AuthSession | null;
  requiresEmailVerification: boolean;
}

export interface LoginResponse {
  user: UserProfile;
  session: AuthSession;
}

export const authService = {
  async register(input: RegisterInput): Promise<RegisterResponse> {
    const res = await apiRequest<RegisterResponse>('/auth/register', {
      method: 'POST',
      body: input,
      auth: false,
    });
    if (res.data.session) {
      setStoredSession(res.data.session);
    }
    return res.data;
  },

  async login(input: { email: string; password: string }): Promise<LoginResponse> {
    const res = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: input,
      auth: false,
    });
    setStoredSession(res.data.session);
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST', retryOnUnauthorized: false });
    } finally {
      setStoredSession(null);
    }
  },

  async forgotPassword(email: string): Promise<void> {
    await apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      auth: false,
    });
  },

  async resetPassword(input: {
    accessToken?: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    await apiRequest('/auth/reset-password', {
      method: 'POST',
      body: input,
      auth: Boolean(input.accessToken),
    });
  },

  async getMe(signal?: AbortSignal): Promise<UserProfile> {
    const res = await apiRequest<{ user: UserProfile }>('/auth/me', { signal });
    return res.data.user;
  },
};
