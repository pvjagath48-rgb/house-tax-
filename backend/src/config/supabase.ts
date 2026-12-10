import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.js';
import { ServiceUnavailableError } from '../utils/errors.js';

export interface SupabaseGateway {
  getAnonClient(): SupabaseClient;
  getUserClient(accessToken: string): SupabaseClient;
  getAdminClient(): SupabaseClient;
}

const defaultGateway: SupabaseGateway = {
  getAnonClient() {
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
      throw new ServiceUnavailableError(
        'Supabase public client is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.',
        'SUPABASE_NOT_CONFIGURED',
      );
    }
    return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  },

  getUserClient(accessToken: string) {
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
      throw new ServiceUnavailableError(
        'Supabase client is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.',
        'SUPABASE_NOT_CONFIGURED',
      );
    }
    return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  },

  getAdminClient() {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new ServiceUnavailableError(
        'Supabase privileged client is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
        'SUPABASE_ADMIN_NOT_CONFIGURED',
      );
    }
    return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  },
};

let activeGateway: SupabaseGateway = defaultGateway;

export function setSupabaseGateway(custom: SupabaseGateway): void {
  activeGateway = custom;
}

export function resetSupabaseGateway(): void {
  activeGateway = defaultGateway;
}

export function getSupabaseAnonClient(): SupabaseClient {
  return activeGateway.getAnonClient();
}

export function getSupabaseUserClient(accessToken: string): SupabaseClient {
  return activeGateway.getUserClient(accessToken);
}

export function getSupabaseAdminClient(): SupabaseClient {
  return activeGateway.getAdminClient();
}
