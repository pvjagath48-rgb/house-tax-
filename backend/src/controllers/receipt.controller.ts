import type { Request, Response } from 'express';
import { receiptService } from '../services/receipt.service.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const receiptController = {
  async list(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await receiptService.listCitizenReceipts(req.supabaseUserClient, req.user, {
      page,
      limit,
    });
    sendSuccess(res, {
      message: 'Receipts retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async getById(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const receipt = await receiptService.getReceiptById(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );
    sendSuccess(res, {
      message: 'Receipt retrieved',
      data: { receipt },
    });
  },

  async download(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const { receipt, pdfBuffer } = await receiptService.generateReceiptPdf(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="NIVARA-${receipt.receipt_number}.pdf"`,
    );
    res.setHeader('Content-Length', pdfBuffer.length);
    res.status(200).send(pdfBuffer);
  },
};
