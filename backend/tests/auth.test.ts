import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetSupabaseGateway, setSupabaseGateway } from '../src/config/supabase.js';
import { createMockSupabaseEnvironment } from './helpers/mockSupabase.js';

describe('Authentication & Security Enforcement', () => {
  const app = createApp();

  beforeEach(() => {
    const mock = createMockSupabaseEnvironment();
    setSupabaseGateway(mock.gateway);
  });

  afterEach(() => {
    resetSupabaseGateway();
  });

  it('rejects requests with missing, invalid, or expired tokens', async () => {
    const missing = await request(app).get('/api/auth/me');
    expect(missing.status).toBe(401);
    expect(missing.body.code).toBe('MISSING_TOKEN');

    const invalid = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer completely-invalid');
    expect(invalid.status).toBe(401);
    expect(invalid.body.code).toBe('INVALID_TOKEN');

    const expired = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer expired-token');
    expect(expired.status).toBe(401);
    expect(expired.body.code).toBe('INVALID_TOKEN');
  });

  it('prevents role escalation on public registration and profile update', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Citizen',
      email: 'alice@example.com',
      phone: '+91 9988776655',
      password: 'Password123',
      confirmPassword: 'Password123',
      address: '42 Green Avenue, Ward 1',
      role: 'admin',
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('registers citizen, logs in, retrieves profile, and blocks admin routes for citizens', async () => {
    const mock = createMockSupabaseEnvironment();
    setSupabaseGateway(mock.gateway);

    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Rohan Sharma',
      email: 'rohan@example.com',
      phone: '+91 9988776655',
      password: 'ValidPass123',
      confirmPassword: 'ValidPass123',
      address: '42 Green Avenue, Ward 1',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.role).toBe('citizen');
    expect(reg.body.data.user.emailConfirmed).toBe(true);
    expect(reg.body.data.requiresEmailVerification).toBeUndefined();
    expect(reg.body.data.session.accessToken).toBeTruthy();

    const logout = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${reg.body.data.session.accessToken}`);
    expect(logout.status).toBe(200);

    const login = await request(app).post('/api/auth/login').send({
      email: 'rohan@example.com',
      password: 'ValidPass123',
    });
    expect(login.status).toBe(200);
    const token = login.body.data.session.accessToken;

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.role).toBe('citizen');

    const profileUpdateEscalation = await request(app)
      .patch('/api/profiles/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'super_admin' });
    expect(profileUpdateEscalation.status).toBe(400);

    const adminAttempt = await request(app)
      .get('/api/admin/dashboard/overview')
      .set('Authorization', `Bearer ${token}`);
    expect(adminAttempt.status).toBe(403);
  });
});
