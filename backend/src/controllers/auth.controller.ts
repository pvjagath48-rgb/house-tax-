import type { Request, Response } from 'express';
import { invalidateAuthCacheByToken } from '../middleware/auth.js';
import { authService } from '../services/auth.service.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const result = await authService.registerCitizen(req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Citizen account registered successfully',
      data: result,
    });
  },

  async login(req: Request, res: Response): Promise<void> {
    const result = await authService.login(req.body);
    sendSuccess(res, {
      message: 'Login successful',
      data: result,
    });
  },

  async logout(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    await authService.logout(req.user.accessToken);
    invalidateAuthCacheByToken(req.user.accessToken);
    sendSuccess(res, {
      message: 'Session terminated successfully',
      data: { loggedOut: true },
    });
  },

  async refresh(req: Request, res: Response): Promise<void> {
    const session = await authService.refreshSession(req.body.refreshToken);
    sendSuccess(res, {
      message: 'Session refreshed successfully',
      data: { session },
    });
  },

  async forgotPassword(req: Request, res: Response): Promise<void> {
    await authService.forgotPassword(req.body.email);
    sendSuccess(res, {
      message: 'If an account matches that email, a password recovery link has been sent.',
      data: { sent: true },
    });
  },

  async resetPassword(req: Request, res: Response): Promise<void> {
    const token = req.user?.accessToken ?? req.body.accessToken;
    if (!token) {
      throw new UnauthorizedError('Valid recovery access token is required to reset password');
    }
    await authService.resetPassword(token, req.body.newPassword);
    invalidateAuthCacheByToken(token);
    sendSuccess(res, {
      message: 'Password updated successfully',
      data: { updated: true },
    });
  },

  async me(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    sendSuccess(res, {
      message: 'Authenticated user retrieved',
      data: {
        user: req.user.profile,
      },
    });
  },
};
