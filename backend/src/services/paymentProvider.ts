import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import { env, getRazorpayConfigStatus } from '../config/env.js';
import { BadRequestError, ForbiddenError, ServiceUnavailableError } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';

export interface RazorpayOrderClient {
  orders: {
    create(params: {
      amount: number;
      currency: string;
      receipt: string;
      notes?: Record<string, string>;
    }): Promise<{ id: string; amount: number; currency: string; status?: string }>;
  };
}

let customRazorpayFactory:
  ((creds: { keyId: string; keySecret: string }) => RazorpayOrderClient) | null = null;

export function setRazorpayClientFactory(
  factory: (creds: { keyId: string; keySecret: string }) => RazorpayOrderClient,
): void {
  customRazorpayFactory = factory;
}

export function resetRazorpayClientFactory(): void {
  customRazorpayFactory = null;
}

export interface GatewayOrderResult {
  provider: 'razorpay' | 'simulated';
  gatewayMode: 'test' | 'live' | 'simulated';
  isSimulated: boolean;
  gatewayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId?: string;
  simulatedCheckout?: {
    notice: string;
    samplePaymentId: string;
    sampleSignature: string;
  };
}

export interface PaymentGatewayProvider {
  createOrder(input: {
    amount: number;
    currency: string;
    receiptRef: string;
    notes?: Record<string, string>;
  }): Promise<GatewayOrderResult>;
  verifySignature(input: {
    gatewayOrderId: string;
    gatewayPaymentId: string;
    gatewaySignature: string;
  }): boolean;
}

const SIMULATED_HMAC_KEY = 'nivara-dev-simulated-gateway-key-do-not-use-in-prod';

export function signPayloadHmac(orderId: string, paymentId: string, secret: string): string {
  return createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

export function signRawWebhookBody(rawBody: Buffer | string, secret: string): string {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export class SimulatedPaymentProvider implements PaymentGatewayProvider {
  async createOrder(input: {
    amount: number;
    currency: string;
    receiptRef: string;
  }): Promise<GatewayOrderResult> {
    if (!env.ENABLE_SIMULATED_PAYMENTS || env.NODE_ENV === 'production') {
      throw new ForbiddenError(
        'Simulated payment mode is disabled in this environment',
        'SIMULATED_PAYMENTS_DISABLED',
      );
    }

    const gatewayOrderId = `SIM_ORD_${randomUUID().slice(0, 12).toUpperCase()}`;
    const samplePaymentId = `SIM_PAY_${randomUUID().slice(0, 12).toUpperCase()}`;
    const sampleSignature = signPayloadHmac(gatewayOrderId, samplePaymentId, SIMULATED_HMAC_KEY);

    return {
      provider: 'simulated',
      gatewayMode: 'simulated',
      isSimulated: true,
      gatewayOrderId,
      amountPaise: toPaise(input.amount),
      currency: input.currency,
      simulatedCheckout: {
        notice: 'SIMULATED DEMONSTRATION MODE — NOT A REAL FINANCIAL TRANSACTION',
        samplePaymentId,
        sampleSignature,
      },
    };
  }

  verifySignature(input: {
    gatewayOrderId: string;
    gatewayPaymentId: string;
    gatewaySignature: string;
  }): boolean {
    if (!env.ENABLE_SIMULATED_PAYMENTS || env.NODE_ENV === 'production') {
      return false;
    }
    const expected = signPayloadHmac(
      input.gatewayOrderId,
      input.gatewayPaymentId,
      SIMULATED_HMAC_KEY,
    );
    return constantTimeHexEqual(expected, input.gatewaySignature);
  }
}

export class RazorpayPaymentProvider implements PaymentGatewayProvider {
  private getCredentials(): { keyId: string; keySecret: string; mode: 'test' | 'live' } {
    const status = getRazorpayConfigStatus(env);
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      throw new ServiceUnavailableError(
        'Razorpay payment gateway is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
        'RAZORPAY_NOT_CONFIGURED',
      );
    }
    if (!status.configured) {
      throw new ForbiddenError(
        status.warnings[0] ?? 'Razorpay mode and credentials mismatch',
        'RAZORPAY_MODE_MISMATCH',
      );
    }
    return {
      keyId: env.RAZORPAY_KEY_ID,
      keySecret: env.RAZORPAY_KEY_SECRET,
      mode: status.mode,
    };
  }

  async createOrder(input: {
    amount: number;
    currency: string;
    receiptRef: string;
    notes?: Record<string, string>;
  }): Promise<GatewayOrderResult> {
    const { keyId, keySecret, mode } = this.getCredentials();
    const client: RazorpayOrderClient = customRazorpayFactory
      ? customRazorpayFactory({ keyId, keySecret })
      : (new Razorpay({ key_id: keyId, key_secret: keySecret }) as unknown as RazorpayOrderClient);

    const amountPaise = toPaise(input.amount);
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      throw new BadRequestError('Order amount in paise must be positive', 'INVALID_PAYMENT_AMOUNT');
    }

    const order = await client.orders.create({
      amount: amountPaise,
      currency: input.currency,
      receipt: input.receiptRef.slice(0, 40),
      notes: input.notes,
    });

    return {
      provider: 'razorpay',
      gatewayMode: mode,
      isSimulated: false,
      gatewayOrderId: order.id,
      amountPaise,
      currency: input.currency,
      keyId,
    };
  }

  verifySignature(input: {
    gatewayOrderId: string;
    gatewayPaymentId: string;
    gatewaySignature: string;
  }): boolean {
    const { keySecret } = this.getCredentials();
    const expected = signPayloadHmac(input.gatewayOrderId, input.gatewayPaymentId, keySecret);
    return constantTimeHexEqual(expected, input.gatewaySignature);
  }
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new ServiceUnavailableError(
      'Razorpay webhook secret is not configured. Set RAZORPAY_WEBHOOK_SECRET.',
      'RAZORPAY_WEBHOOK_NOT_CONFIGURED',
    );
  }
  if (!signatureHeader || signatureHeader.trim().length < 10) {
    return false;
  }
  const expected = signRawWebhookBody(rawBody, env.RAZORPAY_WEBHOOK_SECRET);
  return constantTimeHexEqual(expected, signatureHeader.trim());
}

export function resolvePaymentProvider(mode: 'razorpay' | 'simulated'): PaymentGatewayProvider {
  if (mode === 'simulated') {
    if (!env.ENABLE_SIMULATED_PAYMENTS || env.NODE_ENV === 'production') {
      throw new BadRequestError(
        'Simulated payments are disabled outside development/demonstration environments',
        'SIMULATED_MODE_UNAVAILABLE',
      );
    }
    return new SimulatedPaymentProvider();
  }
  return new RazorpayPaymentProvider();
}
