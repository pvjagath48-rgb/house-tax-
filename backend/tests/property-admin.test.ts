import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetSupabaseGateway, setSupabaseGateway } from '../src/config/supabase.js';
import { createMockSupabaseEnvironment } from './helpers/mockSupabase.js';

const WARD_ID = '11111111-1111-4111-8111-111111111111';

describe('Property Management, Documents & Admin Verification', () => {
  const app = createApp();
  let mock: ReturnType<typeof createMockSupabaseEnvironment>;

  beforeEach(() => {
    mock = createMockSupabaseEnvironment();
    setSupabaseGateway(mock.gateway);
  });

  afterEach(() => {
    resetSupabaseGateway();
  });

  it('registers property for authenticated citizen and blocks another citizen from accessing it', async () => {
    const citizenA = mock.seedUser('citizen', 'a@example.com');
    const citizenB = mock.seedUser('citizen', 'b@example.com');

    const created = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizenA.token}`)
      .send({
        wardId: WARD_ID,
        addressLine: '12 Emerald Terrace',
        city: 'Bengaluru',
        postalCode: '560001',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        builtUpAreaSqft: 1800,
        landAreaSqft: 2400,
        constructionYear: 2021,
        floors: 2,
      });

    expect(created.status).toBe(201);
    const propId = created.body.data.property.id;
    expect(created.body.data.property.owner_id).toBe(citizenA.id);
    expect(created.body.data.property.verification_status).toBe('pending');

    const ownGet = await request(app)
      .get(`/api/properties/${propId}`)
      .set('Authorization', `Bearer ${citizenA.token}`);
    expect(ownGet.status).toBe(200);

    const foreignGet = await request(app)
      .get(`/api/properties/${propId}`)
      .set('Authorization', `Bearer ${citizenB.token}`);
    expect(foreignGet.status).toBe(403);
  });

  it('rejects invalid property inputs and forged owner_id fields', async () => {
    const citizen = mock.seedUser('citizen', 'c@example.com');

    const invalid = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId: 'not-a-uuid',
        owner_id: '22222222-2222-4222-8222-222222222222',
        builtUpAreaSqft: -10,
      });

    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');
  });

  it('prevents citizens from approving properties, enforces rejection reasons, and logs admin approval', async () => {
    const citizen = mock.seedUser('citizen', 'owner@example.com');
    const admin = mock.seedUser('admin', 'admin@example.com');

    const created = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId: WARD_ID,
        addressLine: '88 Civic Plaza',
        city: 'Bengaluru',
        postalCode: '560002',
        propertyType: 'commercial',
        usageCategory: 'commercial',
        builtUpAreaSqft: 3200,
        landAreaSqft: 4000,
        constructionYear: 2019,
        floors: 3,
      });
    const propId = created.body.data.property.id;

    const citizenApproveAttempt = await request(app)
      .patch(`/api/admin/properties/${propId}/approve`)
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(citizenApproveAttempt.status).toBe(403);

    const missingReasonReject = await request(app)
      .patch(`/api/admin/properties/${propId}/reject`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'Short' });
    expect(missingReasonReject.status).toBe(400);

    const adminApprove = await request(app)
      .patch(`/api/admin/properties/${propId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminApprove.status).toBe(200);
    expect(adminApprove.body.data.property.verification_status).toBe('approved');
    expect(mock.db.admin_activity_logs.length).toBeGreaterThanOrEqual(1);
  });

  it('validates uploaded PDF magic bytes and issues short-lived signed URLs', async () => {
    const citizen = mock.seedUser('citizen', 'docowner@example.com');
    const other = mock.seedUser('citizen', 'intruder@example.com');

    const created = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId: WARD_ID,
        addressLine: '70 Lake Road',
        city: 'Bengaluru',
        postalCode: '560003',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        builtUpAreaSqft: 1200,
        landAreaSqft: 1500,
        constructionYear: 2022,
        floors: 1,
      });
    const propId = created.body.data.property.id;

    const fakePdf = await request(app)
      .post(`/api/properties/${propId}/documents`)
      .set('Authorization', `Bearer ${citizen.token}`)
      .field('documentType', 'ownership_deed')
      .attach('file', Buffer.from('NOT_A_PDF'), {
        filename: 'deed.pdf',
        contentType: 'application/pdf',
      });
    expect(fakePdf.status).toBe(400);
    expect(fakePdf.body.code).toBe('INVALID_FILE_SIGNATURE');

    const validPdf = await request(app)
      .post(`/api/properties/${propId}/documents`)
      .set('Authorization', `Bearer ${citizen.token}`)
      .field('documentType', 'ownership_deed')
      .attach('file', Buffer.from('%PDF-1.4\nSample Deed'), {
        filename: 'deed.pdf',
        contentType: 'application/pdf',
      });
    expect(validPdf.status).toBe(201);
    const docId = validPdf.body.data.document.id;

    const signedOwn = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(signedOwn.status).toBe(200);
    expect(signedOwn.body.data.signedUrl).toContain('https://storage.local/signed/');

    const signedOther = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(signedOther.status).toBe(403);
  });
});
