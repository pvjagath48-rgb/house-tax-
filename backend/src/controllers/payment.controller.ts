import type { Request, Response } from 'express';
import { paymentService } from '../services/payment.service.js';
import { UnauthorizedError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const paymentController = {
  getConfig(_req: Request, res: Response): void {
    const config = paymentService.getGatewayConfig();
    sendSuccess(res, {
      message: 'Payment gateway configuration status retrieved',
      data: config,
    });
  },

  async webhook(req: Request, res: Response): Promise<void> {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
    const signatureHeader = req.header('x-razorpay-signature') ?? undefined;
    const eventIdHeader = req.header('x-razorpay-event-id') ?? undefined;
    const result = await paymentService.handleWebhook({
      rawBody,
      signatureHeader,
      eventIdHeader,
      payload: req.body,
    });
    sendSuccess(res, {
      message: result.duplicate
        ? 'Webhook event already processed'
        : 'Webhook event verified and processed',
      data: result,
    });
  },

  async createOrder(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const result = await paymentService.createOrder(req.user, req.body);
    sendSuccess(res, {
      statusCode: result.idempotentReplay ? 200 : 201,
      message: result.isSimulated
        ? 'Simulated payment order created (demonstration mode)'
        : 'Payment order created',
      data: result,
    });
  },

  async submitUpi(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const payment = await paymentService.submitUpiPayment(req.user, req.body);
    sendSuccess(res, { statusCode: 201, message: 'Payment details submitted and awaiting administrator verification', data: { payment } });
  },

  async verify(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const result = await paymentService.verifyPayment(req.user, req.body);
    sendSuccess(res, {
      message: result.alreadyProcessed
        ? 'Payment was already verified and processed'
        : 'Payment verified and receipt issued',
      data: result,
    });
  },

  async list(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await paymentService.listCitizenPayments(req.user, { page, limit });
    sendSuccess(res, {
      message: 'Payments retrieved',
      data: result.items,
      meta: { page, limit, total: result.total },
    });
  },

  async getById(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const payment = await paymentService.getPaymentDetails(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );
    sendSuccess(res, {
      message: 'Payment retrieved',
      data: { payment },
    });
  },

  async getReceipt(req: Request, res: Response): Promise<void> {
    if (!req.user || !req.supabaseUserClient)
      throw new UnauthorizedError('Authentication required');
    const receipt = await paymentService.getReceiptForPayment(
      req.supabaseUserClient,
      req.user,
      String(req.params.id),
    );
    sendSuccess(res, {
      message: 'Payment receipt retrieved',
      data: { receipt },
    });
  },
};
