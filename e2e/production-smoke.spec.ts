import { expect, test } from '@playwright/test';

test('landing page renders and avoids public demo statistics labels', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/NIVARA/i);
  await expect(page.getByRole('heading', { name: /Smarter Properties/i })).toBeVisible();
  await expect(page.getByText('Development Demo Data')).not.toBeVisible();
});

test('citizen routes expose login instead of bypassing authorization', async ({ page }) => {
  await page.goto('/admin/analytics');
  await expect(page).toHaveURL(/\/(login|admin\/login|unauthorized)/);
});

test('public API health response is explicit about database availability', async ({ request }) => {
  const apiBase = process.env.PLAYWRIGHT_API_URL ?? 'http://127.0.0.1:5000/api';
  const response = await request.get(`${apiBase}/health`);
  expect([200, 503]).toContain(response.status());
  const body = await response.json();
  expect(body).toHaveProperty('checks.api', 'healthy');
  expect(['healthy', 'unhealthy', 'not_checked']).toContain(body.checks.database);
  expect(typeof body.requestId).toBe('string');
});
