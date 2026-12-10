import type { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  getSupabaseAdminClient,
  getSupabaseAnonClient,
  getSupabaseUserClient,
} from '../config/supabase.js';
import type { ProfileRecord, UserRole } from '../types/domain.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token.trim();
}

async function resolveAuthenticatedUser(token: string) {
  const anonClient = getSupabaseAnonClient();
  const { data, error } = await anonClient.auth.getUser(token);

  if (error || !data?.user) {
    throw new UnauthorizedError('Invalid or expired access token', 'INVALID_TOKEN');
  }

  const adminClient = getSupabaseAdminClient();
  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('*')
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
