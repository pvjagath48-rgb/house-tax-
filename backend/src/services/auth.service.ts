import { env } from '../config/env.js';
import {
  getSupabaseAdminClient,
  getSupabaseAnonClient,
  getSupabaseUserClient,
} from '../config/supabase.js';
import { profileRepository } from '../repositories/profile.repository.js';
import { BadRequestError, ConflictError, UnauthorizedError } from '../utils/errors.js';
import { communicationService } from './communication.service.js';

export const authService = {
  async registerCitizen(input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    address: string;
  }) {
    const adminClient = getSupabaseAdminClient();
    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.fullName,
        phone: input.phone,
        address: input.address,
      },
    });

    if (createError) {
      if (
        createError.code === 'email_exists' ||
        createError.message.toLowerCase().includes('already registered') ||
        createError.message.toLowerCase().includes('already exists')
      ) {
        throw new ConflictError('An account with this email already exists');
      }
      throw new BadRequestError(createError.message, 'AUTH_REGISTRATION_FAILED');
    }

    if (!created.user) {
      throw new BadRequestError('Unable to complete citizen registration');
    }

    const anonClient = getSupabaseAnonClient();
    const { data: signedIn, error: signInError } = await anonClient.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    if (signInError || !signedIn.user || !signedIn.session) {
      throw new BadRequestError(
        'Your account was created, but automatic sign-in failed. Sign in with your email and password.',
        'REGISTRATION_SIGN_IN_FAILED',
      );
    }

    await communicationService.dispatchEvent({
      userId: created.user.id,
      recipientEmail: created.user.email ?? input.email,
      category: 'account',
      type: 'welcome',
      title: 'Welcome to NIVARA',
      message: `Welcome ${input.fullName}. Your citizen property tax portal account is registered.`,
      templateName: 'welcome',
      templateData: { citizenName: input.fullName },
      dedupeKey: `welcome:${created.user.id}`,
      essentialAccountNotice: true,
    });

    return {
      user: {
        id: created.user.id,
        email: created.user.email ?? input.email,
        role: 'citizen' as const,
        emailConfirmed: true,
      },
      session: {
        accessToken: signedIn.session.access_token,
        refreshToken: signedIn.session.refresh_token,
        expiresAt: signedIn.session.expires_at,
      },
    };
  },

  async login(input: { email: string; password: string }) {
    const anonClient = getSupabaseAnonClient();
    const { data, error } = await anonClient.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });

    if (error || !data.user || !data.session) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const adminClient = getSupabaseAdminClient();
    const profile = await profileRepository.findById(adminClient, data.user.id);
    if (!profile || !profile.is_active) {
      throw new UnauthorizedError(
        'Account profile is inactive or unavailable',
        'ACCOUNT_UNAVAILABLE',
      );
    }

    return {
      user: profile,
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        tokenType: data.session.token_type,
      },
    };
  },

  async logout(accessToken: string) {
    const userClient = getSupabaseUserClient(accessToken);
    const { error } = await userClient.auth.signOut();
    if (error) {
      throw new BadRequestError('Failed to revoke active session', 'LOGOUT_FAILED');
    }
  },

  async refreshSession(refreshToken: string) {
    const anonClient = getSupabaseAnonClient();
    const { data, error } = await anonClient.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.session || !data.user) {
      throw new UnauthorizedError('Refresh token is invalid or expired', 'REFRESH_FAILED');
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      tokenType: data.session.token_type,
    };
  },

  async forgotPassword(email: string) {
    const anonClient = getSupabaseAnonClient();
    const redirectTo = `${env.FRONTEND_URL.split(',')[0]?.trim() ?? 'http://localhost:5173'}/reset-password`;
    const { error } = await anonClient.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) {
      throw new BadRequestError(error.message, 'PASSWORD_RECOVERY_FAILED');
    }

    const adminClient = getSupabaseAdminClient();
    const { data: profiles } = await adminClient
      .from('profiles')
      .select('id, email, full_name')
      .eq('email', email);
    const matched = (
      (profiles ?? []) as Array<{ id: string; email: string; full_name: string }>
    )[0];
    if (matched) {
      await communicationService.dispatchEvent({
        userId: matched.id,
        recipientEmail: matched.email,
        category: 'account',
        type: 'password_reset',
        title: 'Password Recovery Initiated',
        message: 'Check your email for secure instructions to reset your NIVARA password.',
        templateName: 'password_reset',
        templateData: { citizenName: matched.full_name },
        essentialAccountNotice: true,
      });
    }
  },

  async resetPassword(accessToken: string, newPassword: string) {
    const userClient = getSupabaseUserClient(accessToken);
    const { error } = await userClient.auth.updateUser({ password: newPassword });
    if (error) {
      throw new BadRequestError(error.message, 'PASSWORD_RESET_FAILED');
    }
  },
};
