import type { Request, Response } from 'express';
import { documentService } from '../services/document.service.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const documentController = {
  async upload(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const doc = await documentService.uploadDocument(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
      req.body.documentType,
      req.file,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: 'Ownership document uploaded securely to private storage',
      data: { document: doc },
    });
  },

  async getSignedUrl(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const access = await documentService.getSignedDocumentAccess(req.user, String(req.params.id));
    sendSuccess(res, {
      message: 'Short-lived signed document URL generated',
      data: access,
    });
  },

  async remove(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    await documentService.deleteDocument(req.user, String(req.params.id));
    sendSuccess(res, {
      message: 'Document deleted successfully',
      data: { deleted: true },
    });
  },
};
