import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('Backend Core API & Docs', () => {
  const app = createApp();

  it('GET /api/health returns service status without leaking secrets', async () => {
    const response = await request(app).get('/api/health');

    expect([200, 503]).toContain(response.status);
    expect(response.body).toEqual(
      expect.objectContaining({
        environment: expect.any(String),
        status: expect.stringMatching(/^(healthy|degraded)$/),
        checks: expect.objectContaining({
          api: 'healthy',
          database: expect.stringMatching(/^(healthy|unhealthy|not_checked)$/),
        }),
        requestId: expect.any(String),
      }),
    );
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('does not execute scheduled jobs when cron authentication is unconfigured', async () => {
    const response = await request(app).get('/api/cron/tax-reminders');

    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Cron authentication is not configured');
  });

  it('GET /api/docs.json exposes OpenAPI specification in non-production', async () => {
    const response = await request(app).get('/api/docs.json');

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.0.3');
    expect(response.body.paths['/auth/login']).toBeDefined();
    expect(response.body.paths['/admin/dashboard/overview']).toBeDefined();
  });

  it('returns standardized 404 JSON for unknown routes', async () => {
    const response = await request(app).get('/api/non-existent');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'Route not found: GET /api/non-existent',
      code: 'ROUTE_NOT_FOUND',
      errors: [],
    });
  });

  it('returns 400 JSON for malformed JSON payloads', async () => {
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"invalid":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: 'Malformed JSON request body',
      code: 'INVALID_JSON',
      errors: [{ message: 'Malformed JSON request body' }],
    });
  });
});
