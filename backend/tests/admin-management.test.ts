import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetSupabaseGateway, setSupabaseGateway } from '../src/config/supabase.js';
import { createMockSupabaseEnvironment } from './helpers/mockSupabase.js';

const WARD_ID = '11111111-1111-4111-8111-111111111111';

describe('Phase 8 Admin Management, RBAC, Wards, Reports & Super Admin Settings', () => {
  const app = createApp();
  let mock: ReturnType<typeof createMockSupabaseEnvironment>;

  beforeEach(() => {
    mock = createMockSupabaseEnvironment();
    setSupabaseGateway(mock.gateway);
  });

  afterEach(() => {
    resetSupabaseGateway();
  });

  it('blocks citizens from all /api/admin endpoints and enforces super_admin on privileged settings & roles', async () => {
    const citizen = mock.seedUser('citizen', 'citizen@example.com');
    const admin = mock.seedUser('admin', 'admin@example.com');
    const superAdmin = mock.seedUser('super_admin', 'super@example.com');

    const citizenRes = await request(app)
      .get('/api/admin/wards')
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(citizenRes.status).toBe(403);

    const adminSettingsGet = await request(app)
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminSettingsGet.status).toBe(200);

    const adminSettingsPatch = await request(app)
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ activeFinancialYear: '2027-2028' });
    expect(adminSettingsPatch.status).toBe(403);

    const adminUsersList = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminUsersList.status).toBe(403);

    const superSettingsPatch = await request(app)
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ activeFinancialYear: '2027-2028', defaultDueDays: 60 });
    expect(superSettingsPatch.status).toBe(200);
    expect(superSettingsPatch.body.data.activeFinancialYear).toBe('2027-2028');
    expect(superSettingsPatch.body.data.defaultDueDays).toBe(60);

    const selfRoleChange = await request(app)
      .patch(`/api/admin/users/${superAdmin.id}/role`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ role: 'admin' });
    expect(selfRoleChange.status).toBe(400);

    const rolePromote = await request(app)
      .patch(`/api/admin/users/${citizen.id}/role`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ role: 'admin' });
    expect(rolePromote.status).toBe(200);
    expect(rolePromote.body.data.user.role).toBe('admin');
  });

  it('toggles citizen account status and returns enriched citizen profile details', async () => {
    const citizen = mock.seedUser('citizen', 'owner@example.com');
    const admin = mock.seedUser('admin', 'admin@example.com');

    const toggleRes = await request(app)
      .patch(`/api/admin/citizens/${citizen.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isActive: false });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.data.citizen.is_active).toBe(false);

    const detailRes = await request(app)
      .get(`/api/admin/citizens/${citizen.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.citizen.email).toBe('owner@example.com');
    expect(Array.isArray(detailRes.body.data.properties)).toBe(true);
    expect(Array.isArray(detailRes.body.data.assessments)).toBe(true);
    expect(Array.isArray(detailRes.body.data.payments)).toBe(true);
  });

  it('previews assessment calculation without persistence, then generates assessment and surfaces overdue defaulters', async () => {
    const citizen = mock.seedUser('citizen', 'taxpayer@example.com');
    const admin = mock.seedUser('admin', 'admin@example.com');

    const propRes = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId: WARD_ID,
        addressLine: '99 Civic Boulevard',
        city: 'Bengaluru',
        postalCode: '560001',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        builtUpAreaSqft: 1000,
        landAreaSqft: 1200,
        constructionYear: 2019,
        floors: 1,
      });
    const propertyId = propRes.body.data.property.id;

    await request(app)
      .patch(`/api/admin/properties/${propertyId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`);

    const ruleRes = await request(app)
      .post('/api/admin/tax/rules')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ruleName: 'Residential Per SqFt Standard',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        calculationMethod: 'area_rate',
        baseRatePerSqft: 2.5,
        landRatePerSqft: 0.5,
        fixedCharge: 0,
        rebatePercent: 10,
        penaltyPercent: 5,
        effectiveFrom: '2026-01-01',
        dueDateDays: 90,
      });
    expect(ruleRes.status).toBe(201);
    const ruleId = ruleRes.body.data.rule.id;

    // Deactivate and re-activate
    const deact = await request(app)
      .patch(`/api/admin/tax/rules/${ruleId}/deactivate`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(deact.body.data.rule.is_active).toBe(false);

    const react = await request(app)
      .patch(`/api/admin/tax/rules/${ruleId}/activate`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(react.body.data.rule.is_active).toBe(true);

    const preview = await request(app)
      .post('/api/admin/assessments/preview')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        propertyId,
        financialYear: '2026-2027',
        taxRuleId: ruleId,
        applyRebate: true,
        applyPenalty: true,
      });
    expect(preview.status).toBe(200);
    expect(preview.body.data.calculation.totalPayable).toBeGreaterThan(0);
    expect(mock.db.tax_assessments.length).toBe(0);

    const created = await request(app)
      .post('/api/admin/assessments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        propertyId,
        financialYear: '2026-2027',
        taxRuleId: ruleId,
        applyRebate: true,
        applyPenalty: true,
      });
    expect(created.status).toBe(201);
    const assessmentId = created.body.data.assessment.id;
    mock.db.tax_assessments[0].due_date = '2020-01-01';

    const defaultersRes = await request(app)
      .get('/api/admin/defaulters')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(defaultersRes.status).toBe(200);
    expect(defaultersRes.body.data.length).toBe(1);
    expect(defaultersRes.body.data[0].overdue_days).toBeGreaterThan(0);

    const remindRes = await request(app)
      .post(`/api/admin/defaulters/${assessmentId}/remind`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(remindRes.status).toBe(201);
    expect(mock.db.notifications.some((n) => n.user_id === citizen.id)).toBe(true);
  });

  it('supports ward CRUD, guards deletion of referenced wards, exports CSV/PDF reports, and sends scoped notifications', async () => {
    const citizen = mock.seedUser('citizen', 'wardowner@example.com');
    const admin = mock.seedUser('admin', 'admin@example.com');

    const wardRes = await request(app)
      .post('/api/admin/wards')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ code: 'WARD-09', name: 'North Hills', zone: 'North', isActive: true });
    expect(wardRes.status).toBe(201);
    const wardId = wardRes.body.data.ward.id;

    await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId,
        addressLine: '7 Hillcrest',
        city: 'Bengaluru',
        postalCode: '560009',
        propertyType: 'commercial',
        usageCategory: 'rented',
        builtUpAreaSqft: 2200,
        landAreaSqft: 2500,
        constructionYear: 2022,
        floors: 2,
      });

    const delBlocked = await request(app)
      .delete(`/api/admin/wards/${wardId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delBlocked.status).toBe(409);

    const newWard = await request(app)
      .post('/api/admin/wards')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ code: 'WARD-10', name: 'East Basin', zone: 'East', isActive: true });
    const delOk = await request(app)
      .delete(`/api/admin/wards/${newWard.body.data.ward.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delOk.status).toBe(200);

    const jsonReport = await request(app)
      .get('/api/admin/reports?category=ward_wise&format=json')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(jsonReport.status).toBe(200);
    expect(jsonReport.body.data.length).toBeGreaterThanOrEqual(2);

    const csvReport = await request(app)
      .get('/api/admin/reports?category=property_registration&format=csv')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(csvReport.status).toBe(200);
    expect(csvReport.headers['content-type']).toContain('text/csv');

    const pdfReport = await request(app)
      .get('/api/admin/reports?category=property_registration&format=pdf')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(pdfReport.status).toBe(200);
    expect(pdfReport.headers['content-type']).toContain('application/pdf');

    const notifyRes = await request(app)
      .post('/api/admin/notifications')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        targetScope: 'ward',
        wardId,
        type: 'property_notice',
        title: 'Ward Audit Notice',
        message: 'Annual ward survey starts next week.',
      });
    expect(notifyRes.status).toBe(201);
    expect(notifyRes.body.data.sentCount).toBe(1);
  });
});
