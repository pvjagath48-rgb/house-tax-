import type { PaginationMeta, Payment, Receipt } from '../types/portal';
import { apiRequest } from './api';

export interface GatewayConfigResponse {
  razorpayEnabled: boolean;
  razorpayMode: 'test' | 'live';
  keyId: string | null;
  webhookConfigured: boolean;
  simulatedPaymentsEnabled: boolean;
  warnings: string[];
  upiQr: { enabled: boolean; assetUrl: string; instructions: string };
}

export interface CreateOrderResponse {
  payment: Payment;
  gatewayKeyId?: string;
  checkout?: {
    keyId: string;
    orderId: string;
    amountPaise: number;
    currency: string;
    mode: 'test' | 'live' | 'simulated';
  };
  isSimulated: boolean;
  idempotentReplay: boolean;
  simulatedCheckout?: {
    notice: string;
    samplePaymentId: string;
    sampleSignature: string;
  };
}

export interface VerifyPaymentResponse {
  payment: Payment;
  receipt: Receipt | null;
  alreadyProcessed: boolean;
}

export const paymentService = {
  async getConfig(signal?: AbortSignal): Promise<GatewayConfigResponse> {
    const res = await apiRequest<GatewayConfigResponse>('/payments/config', { signal });
    return res.data;
  },

  async createOrder(input: {
    assessmentId: string;
    mode: 'razorpay' | 'simulated';
    idempotencyKey?: string;
  }): Promise<CreateOrderResponse> {
    const res = await apiRequest<CreateOrderResponse>('/payments/create-order', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async submitUpi(input: {
    assessmentId: string;
    transactionReference: string;
    amount: number;
    paymentDate: string;
    paymentApp: 'google_pay' | 'phonepe' | 'paytm' | 'bhim' | 'other';
    remarks?: string;
  }) {
    const res = await apiRequest<{ payment: Payment }>('/payments/upi/submit', { method: 'POST', body: input });
    return res.data.payment;
  },

  async verify(input: {
    paymentId: string;
    gatewayOrderId: string;
    gatewayPaymentId: string;
    gatewaySignature: string;
    paymentMethod?: string;
  }): Promise<VerifyPaymentResponse> {
    const res = await apiRequest<VerifyPaymentResponse>('/payments/verify', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async list(page = 1, limit = 50, signal?: AbortSignal) {
    const res = await apiRequest<Payment[], PaginationMeta>(
      `/payments?page=${page}&limit=${limit}`,
      { signal },
    );
    return { items: res.data, meta: res.meta };
  },

  async getById(id: string, signal?: AbortSignal): Promise<Payment> {
    const res = await apiRequest<{ payment: Payment }>(`/payments/${id}`, { signal });
    return res.data.payment;
  },

  async getReceiptForPayment(paymentId: string, signal?: AbortSignal): Promise<Receipt> {
    const res = await apiRequest<{ receipt: Receipt }>(`/payments/${paymentId}/receipt`, {
      signal,
    });
    return res.data.receipt;
  },
};
