import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthenticatedUser } from './domain.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
    interface Request {
      user?: AuthenticatedUser;
      supabaseUserClient?: SupabaseClient;
      rawBody?: Buffer;
    }
  }
}

export {};
