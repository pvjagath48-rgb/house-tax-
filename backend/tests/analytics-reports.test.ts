import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetSupabaseGateway, setSupabaseGateway } from '../src/config/supabase.js';
import { analyticsRepository } from '../src/repositories/analytics.repository.js';
import {
  escapeCsvCell,
  renderCsvReport,
  renderPdfReport,
  renderXlsxReport,
  sanitizeFormulaCell,
} from '../src/services/reportRenderer.js';
import { reportService } from '../src/services/report.service.js';
import { createMockSupabaseEnvironment } from './helpers/mockSupabase.js';

const WARD_1 = '11111111-1111-4111-8111-111111111111';
const WARD_2 = '22222222-2222-4222-8222-222222222222';

describe('Phase 11 — Advanced Analytics, Financial Accuracy, PDF/XLSX/CSV Exports & Report Jobs', () => {
  const app = createApp();
  let mock: ReturnType<typeof createMockSupabaseEnvironment>;

  beforeEach(() => {
    mock = createMockSupabaseEnvironment();
    mock.db.wards.push({
      id: WARD_2,
      code: 'WARD-02',
      name: 'Northridge Boulevard',
      zone: 'North',
      is_active: true,
    });
    setSupabaseGateway(mock.gateway);
  });

  afterEach(() => {
    resetSupabaseGateway();
  });

  it('reads analytics summaries beyond Supabase’s 1000-row page limit', async () => {
    const gateway = createMockSupabaseEnvironment();
    setSupabaseGateway(gateway.gateway);

    for (let index = 0; index < 1_001; index += 1) {
      gateway.db.properties.push({
        id: randomUUID(),
        property_number: `NIV-BULK-${index}`,
        owner_id: randomUUID(),
        ward_id: WARD_1,
        address_line: 'Bulk test address',
        city: 'Bengaluru',
        postal_code: '560001',
        property_type: 'residential',
        usage_category: 'self_occupied',
        built_up_area_sqft: 1000,
        land_area_sqft: 1200,
        construction_year: 2020,
        floors: 1,
        verification_status: 'approved',
        rejection_reason: null,
        verified_by: null,
        verified_at: null,
        is_archived: false,
        created_at: '2026-04-01T00:00:00.000Z',
        updated_at: '2026-04-01T00:00:00.000Z',
      });
    }

    const rows = await analyticsRepository.listActivePropertiesSummary(
      gateway.gateway.getAdminClient(),
    );

    expect(rows).toHaveLength(1_001);
  });

  function seedComplexFinancialDataset() {
    const citizen1 = mock.seedUser('citizen', 'c1@example.com');
    const citizen2 = mock.seedUser('citizen', 'c2@example.com');
    const admin = mock.seedUser('admin', 'admin@nivara.local');

    const prop1 = {
      id: randomUUID(),
      property_number: 'NIV-2026-0001',
      owner_id: citizen1.id,
      ward_id: WARD_1,
      address_line: '10 Emerald Street',
      city: 'Bengaluru',
      postal_code: '560001',
      property_type: 'residential',
      usage_category: 'self_occupied',
      built_up_area_sqft: 1200,
      land_area_sqft: 1500,
      construction_year: 2020,
      floors: 2,
      verification_status: 'approved',
      rejection_reason: null,
      verified_by: admin.id,
      verified_at: '2026-04-02T10:00:00.000Z',
      is_archived: false,
      created_at: '2026-04-02T09:00:00.000Z',
      updated_at: '2026-04-02T10:00:00.000Z',
    };

    const prop2 = {
      id: randomUUID(),
      property_number: 'NIV-2026-0002',
      owner_id: citizen2.id,
      ward_id: WARD_2,
      address_line: '22 Commerce Plaza',
      city: 'Bengaluru',
      postal_code: '560002',
      property_type: 'commercial',
      usage_category: 'commercial',
      built_up_area_sqft: 2400,
      land_area_sqft: 2400,
      construction_year: 2021,
      floors: 3,
      verification_status: 'pending',
      rejection_reason: null,
      verified_by: null,
      verified_at: null,
      is_archived: false,
      created_at: '2026-05-10T09:00:00.000Z',
      updated_at: '2026-05-10T09:00:00.000Z',
    };

    const prop3 = {
      id: randomUUID(),
      property_number: 'NIV-2026-0003',
      owner_id: citizen2.id,
      ward_id: WARD_2,
      address_line: '88 Industrial Estate',
      city: 'Bengaluru',
      postal_code: '560003',
      property_type: 'industrial',
      usage_category: 'commercial',
      built_up_area_sqft: 5000,
      land_area_sqft: 6000,
      construction_year: 2018,
      floors: 1,
      verification_status: 'rejected',
      rejection_reason: 'Missing occupancy deed',
      verified_by: admin.id,
      verified_at: '2026-05-15T10:00:00.000Z',
      is_archived: false,
      created_at: '2026-05-12T09:00:00.000Z',
      updated_at: '2026-05-15T10:00:00.000Z',
    };

    mock.db.properties.push(prop1, prop2, prop3);

    // Assessment 1 (prop1, FY 2026-2027): 5000.00 INR
    // Partial payments: 2000.00 + 1500.00 verified; plus pending 1500, failed 5000, authorized 1000 (MUST NOT count!)
    const assess1 = {
      id: randomUUID(),
      assessment_number: 'ASSESS-2026-A1',
      property_id: prop1.id,
      owner_id: citizen1.id,
      tax_rule_id: randomUUID(),
      rule_version: 1,
      financial_year: '2026-2027',
      calculation_inputs: {},
      rule_snapshot: {},
      taxable_value: 5000,
      base_tax: 5000,
      rebate_amount: 0,
      penalty_amount: 0,
      total_payable: 5000,
      amount_paid: 3500,
      outstanding_amount: 1500,
      due_date: '2025-01-01', // Overdue > 90 days
      status: 'overdue',
      issued_by: admin.id,
      created_at: '2026-04-05T10:00:00.000Z',
      updated_at: '2026-04-05T10:00:00.000Z',
    };

    // Assessment 2 (prop2, FY 2026-2027): 10000.00 INR
    // Paid 10000.00 verified, then partially refunded 2500.00 (processed) + 1000 pending refund + 500 failed refund
    // Net paid = 7500.00, Outstanding = 2500.00
    const assess2 = {
      id: randomUUID(),
      assessment_number: 'ASSESS-2026-A2',
      property_id: prop2.id,
      owner_id: citizen2.id,
      tax_rule_id: randomUUID(),
      rule_version: 1,
      financial_year: '2026-2027',
      calculation_inputs: {},
      rule_snapshot: {},
      taxable_value: 10000,
      base_tax: 10000,
      rebate_amount: 0,
      penalty_amount: 0,
      total_payable: 10000,
      amount_paid: 7500,
      outstanding_amount: 2500,
      due_date: '2027-03-31',
      status: 'partially_paid',
      issued_by: admin.id,
      created_at: '2026-05-11T10:00:00.000Z',
      updated_at: '2026-05-11T10:00:00.000Z',
    };

    // Assessment 3 (prop1, FY 2026-2027, CANCELLED): 99999.00 INR -> MUST BE EXCLUDED!
    const assessCancelled = {
      id: randomUUID(),
      assessment_number: 'ASSESS-2026-CANCEL',
      property_id: prop1.id,
      owner_id: citizen1.id,
      tax_rule_id: randomUUID(),
      rule_version: 1,
      financial_year: '2026-2027',
      calculation_inputs: {},
      rule_snapshot: {},
      taxable_value: 99999,
      base_tax: 99999,
      rebate_amount: 0,
      penalty_amount: 0,
      total_payable: 99999,
      amount_paid: 0,
      outstanding_amount: 99999,
      due_date: '2026-08-01',
      status: 'cancelled',
      issued_by: admin.id,
      created_at: '2026-04-06T10:00:00.000Z',
      updated_at: '2026-04-06T10:00:00.000Z',
    };

    // Assessment 4 (prop1, FY 2025-2026): 4000.00 INR, fully paid then FULL REFUND 4000.00
    const assessFullRefund = {
      id: randomUUID(),
      assessment_number: 'ASSESS-2025-RF1',
      property_id: prop1.id,
      owner_id: citizen1.id,
      tax_rule_id: randomUUID(),
      rule_version: 1,
      financial_year: '2025-2026',
      calculation_inputs: {},
      rule_snapshot: {},
      taxable_value: 4000,
      base_tax: 4000,
      rebate_amount: 0,
      penalty_amount: 0,
      total_payable: 4000,
      amount_paid: 0,
      outstanding_amount: 4000,
      due_date: '2026-03-31',
      status: 'unpaid',
      issued_by: admin.id,
      created_at: '2025-10-01T10:00:00.000Z',
      updated_at: '2025-10-01T10:00:00.000Z',
    };

    mock.db.tax_assessments.push(assess1, assess2, assessCancelled, assessFullRefund);

    const p1 = {
      id: randomUUID(),
      assessment_id: assess1.id,
      citizen_id: citizen1.id,
      idempotency_key: 'k1',
      provider: 'razorpay',
      is_simulated: false,
      gateway_order_id: 'ord_1',
      gateway_payment_id: 'pay_1',
      amount: 2000,
      refunded_amount: 0,
      currency: 'INR',
      status: 'verified',
      payment_method: 'upi',
      failure_reason: null,
      verified_at: '2026-04-10T10:00:00.000Z',
      created_at: '2026-04-10T10:00:00.000Z',
      updated_at: '2026-04-10T10:00:00.000Z',
    };
    const p2 = {
      id: randomUUID(),
      assessment_id: assess1.id,
      citizen_id: citizen1.id,
      idempotency_key: 'k2',
      provider: 'razorpay',
      is_simulated: false,
      gateway_order_id: 'ord_2',
      gateway_payment_id: 'pay_2',
      amount: 1500,
      refunded_amount: 0,
      currency: 'INR',
      status: 'verified',
      payment_method: 'card',
      failure_reason: null,
      verified_at: '2026-04-20T10:00:00.000Z',
      created_at: '2026-04-20T10:00:00.000Z',
      updated_at: '2026-04-20T10:00:00.000Z',
    };
    const pPending = {
      id: randomUUID(),
      assessment_id: assess1.id,
      citizen_id: citizen1.id,
      idempotency_key: 'k3',
      provider: 'razorpay',
      is_simulated: false,
      gateway_order_id: 'ord_3',
      gateway_payment_id: null,
      amount: 1500,
      refunded_amount: 0,
      currency: 'INR',
      status: 'pending',
      payment_method: null,
      failure_reason: null,
      verified_at: null,
      created_at: '2026-04-22T10:00:00.000Z',
      updated_at: '2026-04-22T10:00:00.000Z',
    };
    const pAuthorized = {
      id: randomUUID(),
      assessment_id: assess1.id,
      citizen_id: citizen1.id,
      idempotency_key: 'k4',
      provider: 'razorpay',
      is_simulated: false,
      gateway_order_id: 'ord_4',
      gateway_payment_id: 'pay_auth',
      amount: 1000,
      refunded_amount: 0,
      currency: 'INR',
      status: 'authorized',
      payment_method: 'card',
      failure_reason: null,
      verified_at: null,
      created_at: '2026-04-23T10:00:00.000Z',
      updated_at: '2026-04-23T10:00:00.000Z',
    };
    const pFailed = {
      id: randomUUID(),
      assessment_id: assess1.id,
      citizen_id: citizen1.id,
      idempotency_key: 'k5',
      provider: 'razorpay',
      is_simulated: false,
      gateway_order_id: 'ord_5',
      gateway_payment_id: null,
      amount: 5000,
      refunded_amount: 0,
      currency: 'INR',
      status: 'failed',
      payment_method: null,
      failure_reason: 'Insufficient funds',
      verified_at: null,
      created_at: '2026-04-24T10:00:00.000Z',
      updated_at: '2026-04-24T10:00:00.000Z',
    };

    const pPartRefunded = {
      id: randomUUID(),
      assessment_id: assess2.id,
      citizen_id: citizen2.id,
      idempotency_key: 'k6',
      provider: 'razorpay',
      is_simulated: false,
      gateway_order_id: 'ord_6',
      gateway_payment_id: 'pay_6',
      amount: 10000,
      refunded_amount: 2500,
      currency: 'INR',
      status: 'partially_refunded',
      payment_method: 'netbanking',
      failure_reason: null,
      verified_at: '2026-05-15T10:00:00.000Z',
      created_at: '2026-05-15T10:00:00.000Z',
      updated_at: '2026-05-16T10:00:00.000Z',
    };

    const pFullRefunded = {
      id: randomUUID(),
      assessment_id: assessFullRefund.id,
      citizen_id: citizen1.id,
      idempotency_key: 'k7',
      provider: 'razorpay',
      is_simulated: false,
      gateway_order_id: 'ord_7',
      gateway_payment_id: 'pay_7',
      amount: 4000,
      refunded_amount: 4000,
      currency: 'INR',
      status: 'refunded',
      payment_method: 'upi',
      failure_reason: null,
      verified_at: '2025-10-10T10:00:00.000Z',
      created_at: '2025-10-10T10:00:00.000Z',
      updated_at: '2025-10-12T10:00:00.000Z',
    };

    mock.db.payments.push(p1, p2, pPending, pAuthorized, pFailed, pPartRefunded, pFullRefunded);

    mock.db.payment_refunds.push(
      {
        id: randomUUID(),
        payment_id: pPartRefunded.id,
        assessment_id: assess2.id,
        amount: 2500,
        status: 'processed',
        refund_reference: 'rfnd_ok_1',
        reason: 'Area revision',
        processed_at: '2026-05-16T10:00:00.000Z',
        created_at: '2026-05-16T10:00:00.000Z',
        updated_at: '2026-05-16T10:00:00.000Z',
      },
      {
        id: randomUUID(),
        payment_id: pPartRefunded.id,
        assessment_id: assess2.id,
        amount: 1000,
        status: 'pending',
        refund_reference: 'rfnd_pend_1',
        reason: 'Pending review',
        processed_at: null,
        created_at: '2026-05-17T10:00:00.000Z',
        updated_at: '2026-05-17T10:00:00.000Z',
      },
      {
        id: randomUUID(),
        payment_id: pPartRefunded.id,
        assessment_id: assess2.id,
        amount: 500,
        status: 'failed',
        refund_reference: 'rfnd_fail_1',
        reason: 'Bank rejected',
        processed_at: null,
        created_at: '2026-05-18T10:00:00.000Z',
        updated_at: '2026-05-18T10:00:00.000Z',
      },
      {
        id: randomUUID(),
        payment_id: pFullRefunded.id,
        assessment_id: assessFullRefund.id,
        amount: 4000,
        status: 'processed',
        refund_reference: 'rfnd_full_1',
        reason: 'Duplicate payment',
        processed_at: '2025-10-12T10:00:00.000Z',
        created_at: '2025-10-12T10:00:00.000Z',
        updated_at: '2025-10-12T10:00:00.000Z',
      },
    );

    return { citizen1, citizen2, admin, prop1, prop2, prop3 };
  }

  it('calculates exact KPIs with integer paise, ignoring pending/authorized/failed payments, pending/failed refunds, and cancelled assessments', async () => {
    const { admin } = seedComplexFinancialDataset();

    const res = await request(app)
      .get('/api/admin/analytics/overview')
      .set('Authorization', `Bearer ${admin.token}`);

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.totalRegisteredProperties).toBe(3);
    expect(data.totalVerifiedProperties).toBe(1);
    expect(data.totalPendingProperties).toBe(1);
    expect(data.totalRegisteredCitizens).toBe(2);

    // Assessed: 5000 + 10000 + 4000 = 19000 (cancelled 99999 excluded!)
    expect(data.totalAssessedTax).toBe(19000);
    // Gross captured: 2000 + 1500 + 10000 + 4000 = 17500 (pending 1500, authorized 1000, failed 5000 excluded!)
    expect(data.grossPaymentCollections).toBe(17500);
    // Processed refunds: 2500 + 4000 = 6500 (pending 1000 and failed 500 excluded!)
    expect(data.totalRefunds).toBe(6500);
    // Net collections: 17500 - 6500 = 11000
    expect(data.netCollections).toBe(11000);
    // Outstanding: (5000 - 3500) + (10000 - 7500) + (4000 - 0) = 1500 + 2500 + 4000 = 8000
    expect(data.outstandingTaxBalance).toBe(8000);
    // Efficiency: (11000 / 19000) * 100 = 57.89%
    expect(data.collectionEfficiency).toBe(57.89);
    // Unfiltered overview must not fabricate comparison numbers
    expect(data.comparisons).toBeNull();
  });

  it('respects Asia/Kolkata timezone and Indian Financial Year boundaries accurately', async () => {
    const citizen = mock.seedUser('citizen', 'tz@example.com');
    const admin = mock.seedUser('admin', 'tzadmin@example.com');

    const propId = randomUUID();
    mock.db.properties.push({
      id: propId,
      property_number: 'NIV-TZ-01',
      owner_id: citizen.id,
      ward_id: WARD_1,
      address_line: '1 Meridian Rd',
      city: 'Bengaluru',
      postal_code: '560001',
      property_type: 'residential',
      usage_category: 'self_occupied',
      built_up_area_sqft: 1000,
      land_area_sqft: 1000,
      construction_year: 2022,
      floors: 1,
      verification_status: 'approved',
      is_archived: false,
      created_at: '2025-05-01T00:00:00.000Z',
      updated_at: '2025-05-01T00:00:00.000Z',
    });

    const aPrevId = randomUUID();
    const aCurrId = randomUUID();
    mock.db.tax_assessments.push(
      {
        id: aPrevId,
        assessment_number: 'ASSESS-FY25',
        property_id: propId,
        owner_id: citizen.id,
        tax_rule_id: randomUUID(),
        rule_version: 1,
        financial_year: '2025-2026',
        calculation_inputs: {},
        rule_snapshot: {},
        taxable_value: 1000,
        base_tax: 1000,
        rebate_amount: 0,
        penalty_amount: 0,
        total_payable: 1000,
        amount_paid: 1000,
        outstanding_amount: 0,
        due_date: '2026-03-31',
        status: 'paid',
        created_at: '2025-06-01T00:00:00.000Z',
        updated_at: '2025-06-01T00:00:00.000Z',
      },
      {
        id: aCurrId,
        assessment_number: 'ASSESS-FY26',
        property_id: propId,
        owner_id: citizen.id,
        tax_rule_id: randomUUID(),
        rule_version: 1,
        financial_year: '2026-2027',
        calculation_inputs: {},
        rule_snapshot: {},
        taxable_value: 2200,
        base_tax: 2200,
        rebate_amount: 0,
        penalty_amount: 0,
        total_payable: 2200,
        amount_paid: 2200,
        outstanding_amount: 0,
        due_date: '2027-03-31',
        status: 'paid',
        created_at: '2026-04-01T00:00:00.000Z',
        updated_at: '2026-04-01T00:00:00.000Z',
      },
    );

    // 2026-03-31T18:29:59.000Z === 2026-03-31 23:59:59 IST -> belongs to FY 2025-2026
    // 2026-03-31T18:30:00.000Z === 2026-04-01 00:00:00 IST -> belongs to FY 2026-2027!
    mock.db.payments.push(
      {
        id: randomUUID(),
        assessment_id: aPrevId,
        citizen_id: citizen.id,
        idempotency_key: 'tz1',
        provider: 'razorpay',
        is_simulated: false,
        gateway_order_id: 'ord_tz1',
        gateway_payment_id: 'pay_tz1',
        amount: 1000,
        refunded_amount: 0,
        currency: 'INR',
        status: 'verified',
        payment_method: 'upi',
        verified_at: '2026-03-31T18:29:59.000Z',
        created_at: '2026-03-31T18:29:59.000Z',
        updated_at: '2026-03-31T18:29:59.000Z',
      },
      {
        id: randomUUID(),
        assessment_id: aCurrId,
        citizen_id: citizen.id,
        idempotency_key: 'tz2',
        provider: 'razorpay',
        is_simulated: false,
        gateway_order_id: 'ord_tz2',
        gateway_payment_id: 'pay_tz2',
        amount: 2200,
        refunded_amount: 0,
        currency: 'INR',
        status: 'verified',
        payment_method: 'upi',
        verified_at: '2026-03-31T18:30:00.000Z',
        created_at: '2026-03-31T18:30:00.000Z',
        updated_at: '2026-03-31T18:30:00.000Z',
      },
    );

    const fy26 = await request(app)
      .get('/api/admin/analytics/overview?financialYear=2026-2027&timezone=Asia/Kolkata')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(fy26.status).toBe(200);
    expect(fy26.body.data.netCollections).toBe(2200);
    expect(fy26.body.data.comparisons.netCollections.previousValue).toBe(1000);
    expect(fy26.body.data.comparisons.netCollections.changePercent).toBe(120);

    const fy25 = await request(app)
      .get('/api/admin/analytics/overview?financialYear=2025-2026&timezone=Asia/Kolkata')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(fy25.status).toBe(200);
    expect(fy25.body.data.netCollections).toBe(1000);

    // Invalid date range must fail cleanly
    const badRange = await request(app)
      .get('/api/admin/analytics/overview?from=2026-06-01&to=2026-05-01')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(badRange.status).toBe(400);
  });

  it('aggregates ward-wise, collection trends (daily/monthly/yearly), property, payment, assessment, and outstanding ageing analytics, and handles empty datasets', async () => {
    const adminEmpty = mock.seedUser('admin', 'empty@nivara.local');
    const emptyOverview = await request(app)
      .get('/api/admin/analytics/overview')
      .set('Authorization', `Bearer ${adminEmpty.token}`);
    expect(emptyOverview.status).toBe(200);
    expect(emptyOverview.body.data.totalAssessedTax).toBe(0);
    expect(emptyOverview.body.data.collectionEfficiency).toBe(0);

    const { admin } = seedComplexFinancialDataset();

    const [wardsRes, dailyRes, monthlyRes, yearlyRes, propsRes, payRes, assessRes, outRes] =
      await Promise.all([
        request(app)
          .get('/api/admin/analytics/wards?financialYear=2026-2027')
          .set('Authorization', `Bearer ${admin.token}`),
        request(app)
          .get('/api/admin/analytics/collections?granularity=daily&financialYear=2026-2027')
          .set('Authorization', `Bearer ${admin.token}`),
        request(app)
          .get('/api/admin/analytics/collections?granularity=monthly&financialYear=2026-2027')
          .set('Authorization', `Bearer ${admin.token}`),
        request(app)
          .get('/api/admin/analytics/collections?granularity=yearly')
          .set('Authorization', `Bearer ${admin.token}`),
        request(app)
          .get('/api/admin/analytics/properties')
          .set('Authorization', `Bearer ${admin.token}`),
        request(app)
          .get('/api/admin/analytics/payments')
          .set('Authorization', `Bearer ${admin.token}`),
        request(app)
          .get('/api/admin/analytics/assessments')
          .set('Authorization', `Bearer ${admin.token}`),
        request(app)
          .get('/api/admin/analytics/outstanding')
          .set('Authorization', `Bearer ${admin.token}`),
      ]);

    expect(wardsRes.status).toBe(200);
    const w1 = wardsRes.body.data.find((w: { wardCode: string }) => w.wardCode === 'WARD-01');
    const w2 = wardsRes.body.data.find((w: { wardCode: string }) => w.wardCode === 'WARD-02');
    expect(w1.assessedAmount).toBe(5000);
    expect(w1.netCollected).toBe(3500);
    expect(w1.outstandingAmount).toBe(1500);
    expect(w2.assessedAmount).toBe(10000);
    expect(w2.grossCollected).toBe(10000);
    expect(w2.refundedAmount).toBe(2500);
    expect(w2.netCollected).toBe(7500);
    expect(w2.outstandingAmount).toBe(2500);

    expect(dailyRes.status).toBe(200);
    expect(dailyRes.body.data.series.length).toBeGreaterThanOrEqual(3);
    expect(monthlyRes.status).toBe(200);
    expect(monthlyRes.body.data.summary.totalNet).toBe(11000);
    expect(yearlyRes.status).toBe(200);

    expect(propsRes.status).toBe(200);
    expect(propsRes.body.data.total).toBe(3);

    expect(payRes.status).toBe(200);
    expect(payRes.body.data.capturedCount).toBe(2);
    expect(payRes.body.data.pendingCount).toBe(2); // pending + authorized
    expect(payRes.body.data.failedCount).toBe(1);
    expect(payRes.body.data.partiallyRefundedCount).toBe(1);
    expect(payRes.body.data.refundedCount).toBe(1);

    expect(assessRes.status).toBe(200);
    expect(assessRes.body.data.totalAssessments).toBe(3);
    expect(assessRes.body.data.cancelledAssessments).toBe(1);

    expect(outRes.status).toBe(200);
    expect(outRes.body.data.totalOutstanding).toBe(8000);
    expect(outRes.body.data.propertiesWithDuesCount).toBe(2);
  });

  it('prevents CSV formula injection, escapes special characters, and renders valid XLSX & PDF reports', async () => {
    expect(sanitizeFormulaCell('=CMD("calc")')).toBe('\'=CMD("calc")');
    expect(sanitizeFormulaCell('+SUM(A1:A2)')).toBe('\'+SUM(A1:A2)');
    expect(sanitizeFormulaCell('-1+1')).toBe('\'-1+1');
    expect(sanitizeFormulaCell('@IMPORTXML()')).toBe('\'@IMPORTXML()');
    expect(sanitizeFormulaCell('\t=1+1')).toBe('\'\t=1+1');
    expect(sanitizeFormulaCell(1250.5)).toBe('1250.5');

    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    const csv = renderCsvReport(
      [
        { key: 'Name', label: 'Name' },
        { key: 'Amount', label: 'Amount' },
      ],
      [{ Name: '=HYPERLINK("http://evil")', Amount: 500 }],
    );
    expect(csv).toContain("'=HYPERLINK");

    const payload = {
      reportType: 'payment_reconciliation',
      title: 'Payment Reconciliation Report',
      description: 'Test reconciliation export',
      generatedAt: '10 Dec 2026, 9:00 pm',
      timezone: 'Asia/Kolkata',
      financialYear: '2026-2027',
      appliedFilters: { 'Financial Year': '2026-2027' },
      columns: [
        { key: 'AssessmentNumber', label: 'Assessment #', widthWeight: 1.2 },
        { key: 'NetCollectedINR', label: 'Net (INR)', type: 'currency' as const, widthWeight: 1 },
      ],
      rows: Array.from({ length: 45 }).map((_, i) => ({
        AssessmentNumber: `ASSESS-2026-${i + 1}`,
        NetCollectedINR: 1500 + i,
      })),
      summaryMetrics: [{ label: 'Audited', value: '45' }],
    };

    const xlsxBuf = await renderXlsxReport(payload);
    expect(xlsxBuf.subarray(0, 2).toString('ascii')).toBe('PK');

    const pdfBuf = await renderPdfReport(payload);
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBuf.byteLength).toBeGreaterThan(2000);
  });

  it('generates all 13 report categories, reconciles report totals with analytics, enforces RBAC, manages report jobs, and cleans up expired reports', async () => {
    const { citizen1, admin } = seedComplexFinancialDataset();

    // Citizen must be blocked from analytics and reports
    const citAnalytics = await request(app)
      .get('/api/admin/analytics/overview')
      .set('Authorization', `Bearer ${citizen1.token}`);
    expect(citAnalytics.status).toBe(403);

    const citReportGen = await request(app)
      .post('/api/admin/reports/generate')
      .set('Authorization', `Bearer ${citizen1.token}`)
      .send({ reportType: 'tax_assessment', outputFormat: 'pdf' });
    expect(citReportGen.status).toBe(403);

    // Unauthenticated must get 401
    const unauth = await request(app).get('/api/admin/reports/catalog');
    expect(unauth.status).toBe(401);

    // Verify all 13 canonical reports execute without error
    const catalogRes = await request(app)
      .get('/api/admin/reports/catalog')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(catalogRes.status).toBe(200);
    expect(catalogRes.body.data).toHaveLength(13);

    for (const item of catalogRes.body.data as Array<{ id: string }>) {
      const repRes = await request(app)
        .get(`/api/admin/reports?category=${item.id}&format=json`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(repRes.status).toBe(200);
      expect(Array.isArray(repRes.body.data)).toBe(true);
    }

    // Reconciliation test: yearly_financial + payment_reconciliation agree with analytics overview
    const [overviewRes, reconRes] = await Promise.all([
      request(app)
        .get('/api/admin/analytics/overview')
        .set('Authorization', `Bearer ${admin.token}`),
      request(app)
        .get('/api/admin/reports?category=payment_reconciliation&format=json')
        .set('Authorization', `Bearer ${admin.token}`),
    ]);

    const reconRows = reconRes.body.data as Array<{
      TotalPayableINR: number;
      CapturedPaymentsINR: number;
      ProcessedRefundsINR: number;
      NetCollectedINR: number;
      ComputedOutstandingINR: number;
      ReconciliationStatus: string;
    }>;

    const sumPayable = reconRows.reduce((s, r) => s + r.TotalPayableINR, 0);
    const sumCaptured = reconRows.reduce((s, r) => s + r.CapturedPaymentsINR, 0);
    const sumRefunds = reconRows.reduce((s, r) => s + r.ProcessedRefundsINR, 0);
    const sumNet = reconRows.reduce((s, r) => s + r.NetCollectedINR, 0);
    const sumOutstanding = reconRows.reduce((s, r) => s + r.ComputedOutstandingINR, 0);

    expect(sumPayable).toBe(overviewRes.body.data.totalAssessedTax);
    expect(sumCaptured).toBe(overviewRes.body.data.grossPaymentCollections);
    expect(sumRefunds).toBe(overviewRes.body.data.totalRefunds);
    expect(sumNet).toBe(overviewRes.body.data.netCollections);
    expect(sumOutstanding).toBe(overviewRes.body.data.outstandingTaxBalance);
    expect(reconRows.every((r) => r.ReconciliationStatus === 'matched')).toBe(true);

    // Direct XLSX download
    const directXlsx = await request(app)
      .get('/api/admin/reports?category=ward_wise_collection&format=xlsx')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(directXlsx.status).toBe(200);
    expect(directXlsx.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );

    // Persistent Report Job Lifecycle: POST generate -> GET job -> GET download stream -> GET signed-url -> DELETE
    const genRes = await request(app)
      .post('/api/admin/reports/generate')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        reportType: 'payment_reconciliation',
        outputFormat: 'pdf',
        filters: { financialYear: '2026-2027' },
      });
    expect(genRes.status).toBe(201);
    const jobId = genRes.body.data.job.id as string;
    expect(genRes.body.data.job.status).toBe('completed');
    expect(genRes.body.data.job.record_count).toBe(2);

    const jobGet = await request(app)
      .get(`/api/admin/reports/${jobId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(jobGet.status).toBe(200);
    expect(jobGet.body.data.job.id).toBe(jobId);

    const streamDl = await request(app)
      .get(`/api/admin/reports/${jobId}/download?mode=stream`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(streamDl.status).toBe(200);
    expect(streamDl.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(streamDl.body).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const signedDl = await request(app)
      .get(`/api/admin/reports/${jobId}/download?mode=signed-url`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(signedDl.status).toBe(200);
    expect(signedDl.body.data.signedUrl).toContain('https://storage.local/signed/');

    // Verify audit logs recorded generate & download
    expect(mock.db.admin_activity_logs.some((l) => l.action === 'report.generate')).toBe(true);
    expect(mock.db.admin_activity_logs.some((l) => l.action === 'report.download')).toBe(true);

    // Expired job is rejected and cleaned up by cleanupExpiredReports
    const jobRow = mock.db.report_jobs.find((j) => j.id === jobId)!;
    jobRow.expires_at = '2020-01-01T00:00:00.000Z';

    const expiredDl = await request(app)
      .get(`/api/admin/reports/${jobId}/download`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(expiredDl.status).toBe(400);
    expect(expiredDl.body.code).toBe('REPORT_EXPIRED');

    const cleanup = await reportService.cleanupExpiredReports();
    expect(cleanup.deletedCount).toBe(1);
    expect(mock.db.report_jobs).toHaveLength(0);
  });

  it('returns the full analytics bundle from GET /api/admin/analytics/bundle in one request', async () => {
    seedComplexFinancialDataset();
    const admin = mock.seedUser('admin', 'admin-bundle@example.com');

    const [bundleRes, overviewRes] = await Promise.all([
      request(app)
        .get('/api/admin/analytics/bundle?granularity=monthly')
        .set('Authorization', `Bearer ${admin.token}`),
      request(app)
        .get('/api/admin/analytics/overview')
        .set('Authorization', `Bearer ${admin.token}`),
    ]);

    expect(bundleRes.status).toBe(200);
    expect(overviewRes.status).toBe(200);
    expect(bundleRes.body.data.overview).toEqual(overviewRes.body.data);
    expect(bundleRes.body.data.collections.granularity).toBe('monthly');
    expect(Array.isArray(bundleRes.body.data.wards)).toBe(true);
    expect(bundleRes.body.data.properties.total).toBe(overviewRes.body.data.totalRegisteredProperties);
    expect(bundleRes.body.data.payments.totalPayments).toBeGreaterThanOrEqual(1);
    expect(bundleRes.body.data.assessments.totalAssessments).toBeGreaterThanOrEqual(1);
    expect(bundleRes.body.data.outstanding.totalOutstanding).toBe(
      overviewRes.body.data.outstandingTaxBalance,
    );
  });
});
