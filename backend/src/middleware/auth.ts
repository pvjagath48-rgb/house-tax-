import { createHash } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import {
  getSupabaseAdminClient,
  getSupabaseAnonClient,
  getSupabaseUserClient,
  isCustomSupabaseGateway,
} from '../config/supabase.js';
import type { ProfileRecord, UserRole } from '../types/domain.js';
import { TtlCoalescedCache } from '../utils/cache.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

const PROFILE_AUTH_COLUMNS =
  'id, email, full_name, phone, address, ward_id, avatar_url, role, is_active, created_at, updated_at';

interface ResolvedAuthContext {
  user: NonNullable<Request['user']>;
  userClient: NonNullable<Request['supabaseUserClient']>;
}

const AUTH_CACHE_TTL_MS = 60_000;

const authSessionCache = new TtlCoalescedCache<ResolvedAuthContext>(
  AUTH_CACHE_TTL_MS,
  500,
  () => env.NODE_ENV === 'test' || isCustomSupabaseGateway(),
);

function hashAccessToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getTokenRemainingTtlMs(token: string): number {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return AUTH_CACHE_TTL_MS;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      exp?: unknown;
    };
    if (typeof payload.exp !== 'number') return AUTH_CACHE_TTL_MS;
    return Math.max(0, Math.min(AUTH_CACHE_TTL_MS, payload.exp * 1000 - Date.now() - 1000));
  } catch {
    return AUTH_CACHE_TTL_MS;
  }
}

export function invalidateAuthCacheByUserId(userId: string): void {
  authSessionCache.deleteWhere((_key, ctx) => ctx.user.id === userId);
}

export function invalidateAuthCacheByToken(token: string): void {
  authSessionCache.delete(hashAccessToken(token));
}

export function clearAuthCache(): void {
  authSessionCache.clear();
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token.trim();
}

async function resolveAuthenticatedUser(token: string): Promise<ResolvedAuthContext> {
  const cacheKey = hashAccessToken(token);
  const maxTtlMs = getTokenRemainingTtlMs(token);

  return authSessionCache.getOrLoad(
    cacheKey,
    async () => {
      const anonClient = getSupabaseAnonClient();
      const { data, error } = await anonClient.auth.getUser(token);

      if (error || !data?.user) {
        throw new UnauthorizedError('Invalid or expired access token', 'INVALID_TOKEN');
      }

      const adminClient = getSupabaseAdminClient();
      const { data: profile, error: profileError } = await adminClient
        .from('profiles')
        .select(PROFILE_AUTH_COLUMNS)
        .eq('id', data.user.id)
        .single<ProfileRecord>();

      if (profileError || !profile) {
        throw new UnauthorizedError('Authenticated user profile not found', 'PROFILE_NOT_FOUND');
      }

      if (!profile.is_active) {
        throw new ForbiddenError('Account has been deactivated', 'ACCOUNT_INACTIVE');
      }

      return {
        user: {
          id: data.user.id,
          email: data.user.email ?? profile.email,
          role: profile.role,
          profile,
          accessToken: token,
        },
        userClient: getSupabaseUserClient(token),
      };
    },
    maxTtlMs,
  );
}

export async function authenticateUser(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new UnauthorizedError('Missing Bearer authorization token', 'MISSING_TOKEN');
    }
    const resolved = await resolveAuthenticatedUser(token);
    req.user = resolved.user;
    req.supabaseUserClient = resolved.userClient;
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuthentication(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const resolved = await resolveAuthenticatedUser(token);
    req.user = resolved.user;
    req.supabaseUserClient = resolved.userClient;
    next();
  } catch {
    next();
  }
}

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('You do not have permission to access this resource'));
      return;
    }
    next();
  };
}

export const requireAdmin = requireRole('admin', 'super_admin');
export const requireSuperAdmin = requireRole('super_admin');
