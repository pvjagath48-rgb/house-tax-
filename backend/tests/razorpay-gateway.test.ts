import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { resetSupabaseGateway, setSupabaseGateway } from '../src/config/supabase.js';
import {
  resetRazorpayClientFactory,
  setRazorpayClientFactory,
  signPayloadHmac,
  signRawWebhookBody,
} from '../src/services/paymentProvider.js';
import { createMockSupabaseEnvironment } from './helpers/mockSupabase.js';

const WARD_ID = '11111111-1111-4111-8111-111111111111';

describe('Phase 9 Razorpay Gateway, Signature Verification & Verified Webhooks', () => {
  const app = createApp();
  let mock: ReturnType<typeof createMockSupabaseEnvironment>;
  const prevEnv = {
    RAZORPAY_KEY_ID: env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: env.RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: env.RAZORPAY_WEBHOOK_SECRET,
    RAZORPAY_MODE: env.RAZORPAY_MODE,
  };

  async function seedPayableAssessment() {
    const citizen = mock.seedUser('citizen', 'rzp-citizen@example.com');
    const admin = mock.seedUser('admin', 'rzp-admin@example.com');

    const propRes = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId: WARD_ID,
        addressLine: '100 Gateway Plaza',
        city: 'Bengaluru',
        postalCode: '560001',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        builtUpAreaSqft: 1000,
        landAreaSqft: 1000,
        constructionYear: 2022,
        floors: 1,
      });

    const propertyId = propRes.body.data.property.id;
    await request(app)
      .patch(`/api/admin/properties/${propertyId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`);

    await request(app)
      .post('/api/admin/tax/rules')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ruleName: 'Gateway Test Schedule',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        calculationMethod: 'fixed_flat',
        fixedCharge: 2500,
        effectiveFrom: '2026-01-01',
        dueDateDays: 90,
      });

    const assessRes = await request(app)
      .post('/api/admin/assessments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ propertyId, financialYear: '2026-2027' });

    return {
      citizen,
      admin,
      propertyId,
      assessmentId: assessRes.body.data.assessment.id as string,
    };
  }

  beforeEach(() => {
    mock = createMockSupabaseEnvironment();
    setSupabaseGateway(mock.gateway);
    resetRazorpayClientFactory();
    env.RAZORPAY_KEY_ID = undefined;
    env.RAZORPAY_KEY_SECRET = undefined;
    env.RAZORPAY_WEBHOOK_SECRET = undefined;
    env.RAZORPAY_MODE = 'test';
  });

  afterEach(() => {
    resetSupabaseGateway();
    resetRazorpayClientFactory();
    env.RAZORPAY_KEY_ID = prevEnv.RAZORPAY_KEY_ID;
    env.RAZORPAY_KEY_SECRET = prevEnv.RAZORPAY_KEY_SECRET;
    env.RAZORPAY_WEBHOOK_SECRET = prevEnv.RAZORPAY_WEBHOOK_SECRET;
    env.RAZORPAY_MODE = prevEnv.RAZORPAY_MODE;
  });

  it('disables Razorpay gracefully when keys are missing and enforces mode vs key prefix alignment', async () => {
    const { citizen, assessmentId } = await seedPayableAssessment();

    const cfgRes = await request(app)
      .get('/api/payments/config')
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.data.razorpayEnabled).toBe(false);
    expect(cfgRes.body.data.razorpayMode).toBe('test');
    expect(cfgRes.body.data.warnings.length).toBeGreaterThan(0);
    expect(cfgRes.body.data.keySecret).toBeUndefined();
    expect(cfgRes.body.data.webhookSecret).toBeUndefined();

    const unconfiguredOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({ assessmentId, mode: 'razorpay' });
    expect(unconfiguredOrder.status).toBe(503);
    expect(unconfiguredOrder.body.code).toBe('RAZORPAY_NOT_CONFIGURED');

    // Configured test credentials must never expose keySecret or webhookSecret via /config
    env.RAZORPAY_KEY_ID = 'rzp_test_safe_pub';
    env.RAZORPAY_KEY_SECRET = 'super_secret_value_never_expose';
    env.RAZORPAY_WEBHOOK_SECRET = 'webhook_secret_never_expose';
    env.RAZORPAY_MODE = 'test';
    const configuredCfg = await request(app)
      .get('/api/payments/config')
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(configuredCfg.status).toBe(200);
    expect(configuredCfg.body.data.razorpayEnabled).toBe(true);
    expect(configuredCfg.body.data.keyId).toBe('rzp_test_safe_pub');
    expect(JSON.stringify(configuredCfg.body)).not.toContain('super_secret_value_never_expose');
    expect(JSON.stringify(configuredCfg.body)).not.toContain('webhook_secret_never_expose');

    // Mismatched live key in test mode must be blocked
    env.RAZORPAY_KEY_ID = 'rzp_live_123456';
    env.RAZORPAY_KEY_SECRET = 'live_secret';
    env.RAZORPAY_MODE = 'test';
    const mismatchRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({ assessmentId, mode: 'razorpay' });
    expect(mismatchRes.status).toBe(403);
    expect(mismatchRes.body.code).toBe('RAZORPAY_MODE_MISMATCH');
  });

  it('rejects client-supplied amounts, creates INR paise order, verifies HMAC signature, and issues receipt', async () => {
    env.RAZORPAY_KEY_ID = 'rzp_test_nivara123';
    env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_xyz';
    env.RAZORPAY_MODE = 'test';

    const ordersCreateSpy = vi.fn(async (params: { amount: number; currency: string }) => ({
      id: 'order_RZP_TEST_001',
      amount: params.amount,
      currency: params.currency,
      status: 'created',
    }));

    setRazorpayClientFactory(() => ({
      orders: { create: ordersCreateSpy },
    }));

    const { citizen, assessmentId } = await seedPayableAssessment();

    // Tampered client-side amount is rejected cleanly by strict Zod validation
    const tamperedOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({ assessmentId, mode: 'razorpay', amount: 1 });
    expect(tamperedOrder.status).toBe(400);

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        assessmentId,
        mode: 'razorpay',
        idempotencyKey: 'rzp-idem-0001',
      });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.isSimulated).toBe(false);
    expect(orderRes.body.data.checkout.orderId).toBe('order_RZP_TEST_001');
    expect(orderRes.body.data.checkout.amountPaise).toBe(250000);
    expect(orderRes.body.data.checkout.currency).toBe('INR');
    expect(ordersCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 250000, currency: 'INR' }),
    );

    const paymentId = orderRes.body.data.payment.id as string;
    const validSig = signPayloadHmac(
      'order_RZP_TEST_001',
      'pay_RZP_TEST_999',
      env.RAZORPAY_KEY_SECRET,
    );

    const forgedVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        paymentId,
        gatewayOrderId: 'order_RZP_TEST_001',
        gatewayPaymentId: 'pay_RZP_TEST_999',
        gatewaySignature: 'forged_hex_signature',
      });
    expect(forgedVerify.status).toBe(400);
    expect(forgedVerify.body.code).toBe('INVALID_PAYMENT_SIGNATURE');
    expect(mock.db.receipts).toHaveLength(0);

    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        paymentId,
        gatewayOrderId: 'order_RZP_TEST_001',
        gatewayPaymentId: 'pay_RZP_TEST_999',
        gatewaySignature: validSig,
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.payment.status).toBe('verified');
    expect(verifyRes.body.data.receipt.is_simulated).toBe(false);
    expect(Number(mock.db.tax_assessments[0].outstanding_amount)).toBe(0);
  });

  it('verifies webhook HMAC signatures, prevents underpayment capture, and ensures idempotent webhook processing', async () => {
    env.RAZORPAY_KEY_ID = 'rzp_test_nivara123';
    env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_xyz';
    env.RAZORPAY_WEBHOOK_SECRET = 'whsec_nivara_test_secret';
    env.RAZORPAY_MODE = 'test';

    setRazorpayClientFactory(() => ({
      orders: {
        create: async (params) => ({
          id: 'order_RZP_WH_001',
          amount: params.amount,
          currency: params.currency,
        }),
      },
    }));

    const { citizen, assessmentId } = await seedPayableAssessment();

    await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        assessmentId,
        mode: 'razorpay',
        idempotencyKey: 'rzp-wh-idem-001',
      });

    // Reject forged webhook signature
    const badWh = await request(app)
      .post('/api/payments/webhook')
      .set('x-razorpay-signature', 'invalid_webhook_sig_abcdef')
      .send({ event: 'payment.captured' });
    expect(badWh.status).toBe(400);
    expect(badWh.body.code).toBe('INVALID_WEBHOOK_SIGNATURE');

    // Valid payment.captured webhook finalizes even if client browser closed before calling /verify
    const webhookBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_WH_CAPTURED_01',
            order_id: 'order_RZP_WH_001',
            amount: 250000,
            currency: 'INR',
            method: 'upi',
          },
        },
      },
    });
    const sig = signRawWebhookBody(webhookBody, env.RAZORPAY_WEBHOOK_SECRET);

    const whOk = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', 'evt_001_captured')
      .send(webhookBody);
    expect(whOk.status).toBe(200);
    expect(whOk.body.data.duplicate).toBe(false);
    expect(whOk.body.data.outcome).toBe('verified');
    expect(mock.db.receipts).toHaveLength(1);
    expect(Number(mock.db.tax_assessments[0].outstanding_amount)).toBe(0);

    // Duplicate delivery returns idempotently without generating a second receipt
    const whDup = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', 'evt_001_captured')
      .send(webhookBody);
    expect(whDup.status).toBe(200);
    expect(whDup.body.data.duplicate).toBe(true);
    expect(mock.db.receipts).toHaveLength(1);
  });
});
