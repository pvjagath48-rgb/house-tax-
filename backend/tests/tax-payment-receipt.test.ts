import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { resetSupabaseGateway, setSupabaseGateway } from '../src/config/supabase.js';
import { SimulatedPaymentProvider } from '../src/services/paymentProvider.js';
import { calculateAssessmentAmounts } from '../src/services/tax.service.js';
import type { TaxRuleRecord } from '../src/types/domain.js';
import { createMockSupabaseEnvironment } from './helpers/mockSupabase.js';

const WARD_ID = '11111111-1111-4111-8111-111111111111';

describe('Tax Engine, Simulated Payments, Idempotency & PDF Receipts', () => {
  const app = createApp();
  let mock: ReturnType<typeof createMockSupabaseEnvironment>;

  beforeEach(() => {
    mock = createMockSupabaseEnvironment();
    setSupabaseGateway(mock.gateway);
  });

  afterEach(() => {
    resetSupabaseGateway();
  });

  it('computes decimal-safe tax calculation breakdown and rejects unsupported method', () => {
    const rule: TaxRuleRecord = {
      id: 'rule-1',
      rule_name: 'Standard Residential Area Rule',
      version: 1,
      ward_id: null,
      property_type: 'residential',
      usage_category: 'self_occupied',
      calculation_method: 'area_rate',
      base_rate_per_sqft: 3.33,
      land_rate_per_sqft: 0.5,
      fixed_charge: 0,
      rebate_percent: 10,
      penalty_percent: 5,
      effective_from: '2026-01-01',
      effective_to: null,
      due_date_days: 90,
      is_active: true,
      created_by: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const result = calculateAssessmentAmounts(
      {
        built_up_area_sqft: 1000,
        land_area_sqft: 500,
        property_type: 'residential',
        usage_category: 'self_occupied',
        ward_id: WARD_ID,
        floors: 1,
      },
      rule,
      { applyRebate: true, applyPenalty: false },
    );

    expect(result.baseTax).toBe(3580);
    expect(result.rebateAmount).toBe(358);
    expect(result.totalPayable).toBe(3222);

    expect(() =>
      calculateAssessmentAmounts(
        {
          built_up_area_sqft: -5,
          land_area_sqft: 100,
          property_type: 'residential',
          usage_category: 'self_occupied',
          ward_id: WARD_ID,
          floors: 1,
        },
        rule,
        { applyRebate: false, applyPenalty: false },
      ),
    ).toThrow(/cannot be negative/i);
  });

  it('prevents missing-rule or duplicate assessment, verifies payment, blocks duplicate payment, and downloads PDF receipt', async () => {
    const citizen = mock.seedUser('citizen', 'payer@example.com');
    const admin = mock.seedUser('admin', 'taxadmin@example.com');

    const propRes = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId: WARD_ID,
        addressLine: '501 Emerald Residency',
        city: 'Bengaluru',
        postalCode: '560004',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        builtUpAreaSqft: 1000,
        landAreaSqft: 1200,
        constructionYear: 2023,
        floors: 1,
      });
    const propId = propRes.body.data.property.id;

    await request(app)
      .patch(`/api/admin/properties/${propId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`);

    // Missing rule check
    const missingRuleAssess = await request(app)
      .post('/api/admin/assessments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ propertyId: propId, financialYear: '2026-2027' });
    expect(missingRuleAssess.status).toBe(422);

    // Create rule
    const ruleRes = await request(app)
      .post('/api/admin/tax/rules')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ruleName: 'Residential FY 26-27',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        calculationMethod: 'area_rate',
        baseRatePerSqft: 4,
        landRatePerSqft: 1,
        rebatePercent: 10,
        penaltyPercent: 5,
        effectiveFrom: '2026-01-01',
        dueDateDays: 60,
      });
    expect(ruleRes.status).toBe(201);

    // Generate assessment
    const assessRes = await request(app)
      .post('/api/admin/assessments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ propertyId: propId, financialYear: '2026-2027', applyRebate: true });
    expect(assessRes.status).toBe(201);
    const assessmentId = assessRes.body.data.assessment.id;
    expect(assessRes.body.data.assessment.total_payable).toBe(4680);

    // Duplicate assessment prevention
    const dupAssess = await request(app)
      .post('/api/admin/assessments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ propertyId: propId, financialYear: '2026-2027' });
    expect(dupAssess.status).toBe(409);

    // Create simulated order with idempotency key
    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        assessmentId,
        mode: 'simulated',
        idempotencyKey: 'idem-key-12345678',
      });
    expect(orderRes.status).toBe(201);
    const paymentId = orderRes.body.data.payment.id;
    const orderId = orderRes.body.data.payment.gateway_order_id;
    const simCheckout = orderRes.body.data.simulatedCheckout;

    // Idempotent replay
    const replayOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        assessmentId,
        mode: 'simulated',
        idempotencyKey: 'idem-key-12345678',
      });
    expect(replayOrder.status).toBe(200);
    expect(replayOrder.body.data.idempotentReplay).toBe(true);

    // Receipt must NOT exist before payment verification
    const prematureReceipt = await request(app)
      .get(`/api/payments/${paymentId}/receipt`)
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(prematureReceipt.status).toBe(400);

    // Failed signature verification
    const badVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        paymentId,
        gatewayOrderId: orderId,
        gatewayPaymentId: simCheckout.samplePaymentId,
        gatewaySignature: 'forged-signature-12345',
      });
    expect(badVerify.status).toBe(400);
    expect(badVerify.body.code).toBe('INVALID_PAYMENT_SIGNATURE');

    // Valid simulated verification
    const goodVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        paymentId,
        gatewayOrderId: orderId,
        gatewayPaymentId: simCheckout.samplePaymentId,
        gatewaySignature: simCheckout.sampleSignature,
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.receipt.is_simulated).toBe(true);
    const receiptId = goodVerify.body.data.receipt.id;

    // Duplicate verification returns idempotently without creating second receipt
    const dupVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        paymentId,
        gatewayOrderId: orderId,
        gatewayPaymentId: simCheckout.samplePaymentId,
        gatewaySignature: simCheckout.sampleSignature,
      });
    expect(dupVerify.status).toBe(200);
    expect(dupVerify.body.data.alreadyProcessed).toBe(true);
    expect(mock.db.receipts).toHaveLength(1);

    // Download PDF receipt
    const pdfRes = await request(app)
      .get(`/api/receipts/${receiptId}/download`)
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Admin dashboard overview reflects real DB records
    const overview = await request(app)
      .get('/api/admin/dashboard/overview')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.totalSuccessfulCollections).toBe(4680);
    expect(overview.body.data.collectionPercentage).toBe(100);
  });

  it('blocks simulated payment provider when production mode is active', async () => {
    const provider = new SimulatedPaymentProvider();
    const prevNodeEnv = env.NODE_ENV;
    (env as { NODE_ENV: string }).NODE_ENV = 'production';
    try {
      await expect(
        provider.createOrder({ amount: 500, currency: 'INR', receiptRef: 'ASSESS-1' }),
      ).rejects.toThrow(/disabled/i);
      expect(
        provider.verifySignature({
          gatewayOrderId: 'SIM_ORD_1',
          gatewayPaymentId: 'SIM_PAY_1',
          gatewaySignature: 'abc',
        }),
      ).toBe(false);
    } finally {
      (env as { NODE_ENV: string }).NODE_ENV = prevNodeEnv;
    }
  });
});
