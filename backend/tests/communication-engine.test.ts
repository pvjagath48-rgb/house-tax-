import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { resetSupabaseGateway, setSupabaseGateway } from '../src/config/supabase.js';
import { runNotificationCleanupJob } from '../src/jobs/notification-cleanup.job.js';
import { runEmailRetryJob } from '../src/jobs/email-retry.job.js';
import { runTaxReminderJob } from '../src/jobs/tax-reminder.job.js';
import { notificationRepository } from '../src/repositories/notification.repository.js';
import { communicationService } from '../src/services/communication.service.js';
import { resetEmailProviderClient, setEmailProviderClient } from '../src/services/emailProvider.js';
import {
  EMAIL_TEMPLATE_CATALOG,
  renderEmailTemplate,
  sanitizeHeaderText,
} from '../src/services/emailTemplates.js';
import { createMockSupabaseEnvironment } from './helpers/mockSupabase.js';

const WARD_ID = '11111111-1111-4111-8111-111111111111';

describe('Phase 10 Communication Engine, Email Templates, Preferences & Cron Jobs', () => {
  const app = createApp();
  let mock: ReturnType<typeof createMockSupabaseEnvironment>;
  let sendSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mock = createMockSupabaseEnvironment();
    setSupabaseGateway(mock.gateway);
    sendSpy = vi.fn(async () => ({ id: 'custom_mock_001', error: null }));
    setEmailProviderClient({ send: sendSpy });
  });

  afterEach(() => {
    resetEmailProviderClient();
    resetSupabaseGateway();
  });

  it('renders all 11 NIVARA templates securely and prevents HTML/header injection', () => {
    expect(EMAIL_TEMPLATE_CATALOG).toHaveLength(11);
    expect(sanitizeHeaderText('Hello\r\nBcc: attacker@evil.com')).toBe(
      'Hello Bcc: attacker@evil.com',
    );

    for (const def of EMAIL_TEMPLATE_CATALOG) {
      const rendered = renderEmailTemplate(def.name, {
        citizenName: '<script>alert(1)</script>',
        propertyNumber: 'NIV-2026-SEC',
        assessmentNumber: 'ASSESS-2026-SEC',
        financialYear: '2026-2027',
        amount: 'INR 1,200.00',
        dueDate: '2026-10-01',
        reason: 'Missing <img src=x onerror=alert(1)> scan',
        paymentReference: 'pay_001',
        receiptNumber: 'RCPT-001',
        title: 'Header\r\nSubject',
        message: 'Safe municipal notice.',
      });

      expect(rendered.html).toContain('NIVARA');
      expect(rendered.html).not.toContain('<script>');
      expect(rendered.html).toContain('&lt;script&gt;');
      expect(rendered.subject).not.toContain('\r');
      expect(rendered.subject).not.toContain('\n');
    }
  });

  it('keeps in-app notifications active without attempting outbound email', async () => {
    const citizen = mock.seedUser('citizen', 'disabled-email@example.com');
    resetEmailProviderClient();

    const result = await communicationService.dispatchEvent({
      userId: citizen.id,
      recipientEmail: citizen.email,
      category: 'system',
      type: 'email_disabled_test',
      title: 'In-app notice',
      message: 'This remains visible in-app.',
      templateName: 'admin_announcement',
      templateData: { title: 'In-app notice', message: 'This remains visible in-app.' },
    });

    expect(result.notificationId).toBeTruthy();
    expect(result.delivery?.provider).toBe('disabled');
    expect(result.delivery?.delivery_status).toBe('permanently_failed');
    expect(
      mock.db.notifications.some((notification) => notification.type === 'email_disabled_test'),
    ).toBe(true);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('dispatches automatic welcome, property, approval/rejection, assessment, and payment emails cleanly', async () => {
    const citizen = mock.seedUser('citizen', 'events@example.com');
    const admin = mock.seedUser('admin', 'comms-admin@example.com');

    // Registration sends the welcome notification without an email-verification notice.
    const regRes = await request(app).post('/api/auth/register').send({
      fullName: 'Priya Nair',
      email: 'priya@example.com',
      phone: '+91 9876543210',
      password: 'StrongPassword123!',
      confirmPassword: 'StrongPassword123!',
      address: '12 Palm Grove',
    });
    expect(regRes.status).toBe(201);
    expect(
      mock.db.notification_deliveries.some(
        (d) => d.template_name === 'welcome' && d.recipient_email === 'priya@example.com',
      ),
    ).toBe(true);
    expect(
      mock.db.notification_deliveries.some((d) => d.template_name === 'email_verification'),
    ).toBe(false);

    // Property registration notifies citizen & admin
    const propRes = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        wardId: WARD_ID,
        addressLine: '55 Green Circle',
        city: 'Bengaluru',
        postalCode: '560001',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        builtUpAreaSqft: 1000,
        landAreaSqft: 1200,
        constructionYear: 2021,
        floors: 1,
      });
    const propertyId = propRes.body.data.property.id;
    expect(
      mock.db.notifications.some(
        (n) => n.user_id === admin.id && n.type === 'property_submitted_admin',
      ),
    ).toBe(true);

    // Property rejection includes reason
    await request(app)
      .patch(`/api/admin/properties/${propertyId}/reject`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'Survey boundary map document missing signature' });
    expect(
      mock.db.notification_deliveries.some(
        (d) =>
          d.template_name === 'property_rejected' &&
          JSON.stringify(d.payload).includes('Survey boundary map'),
      ),
    ).toBe(true);

    // Approve & issue assessment
    await request(app)
      .patch(`/api/admin/properties/${propertyId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`);
    await request(app)
      .post('/api/admin/tax/rules')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ruleName: 'Flat Fixed 2026',
        propertyType: 'residential',
        usageCategory: 'self_occupied',
        calculationMethod: 'fixed_flat',
        fixedCharge: 1800,
        effectiveFrom: '2026-01-01',
        dueDateDays: 30,
      });
    const assessRes = await request(app)
      .post('/api/admin/assessments')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ propertyId, financialYear: '2026-2027' });
    expect(assessRes.status).toBe(201);
    expect(mock.db.notification_deliveries.some((d) => d.template_name === 'tax_assessment')).toBe(
      true,
    );

    // Simulated payment verify triggers payment_confirmation & receipt_available emails
    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        assessmentId: assessRes.body.data.assessment.id,
        mode: 'simulated',
        idempotencyKey: 'comms-pay-idem-1',
      });
    await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        paymentId: orderRes.body.data.payment.id,
        gatewayOrderId: orderRes.body.data.payment.gateway_order_id,
        gatewayPaymentId: orderRes.body.data.simulatedCheckout.samplePaymentId,
        gatewaySignature: orderRes.body.data.simulatedCheckout.sampleSignature,
      });

    expect(
      mock.db.notification_deliveries.some((d) => d.template_name === 'payment_confirmation'),
    ).toBe(true);
    expect(
      mock.db.notification_deliveries.some((d) => d.template_name === 'receipt_available'),
    ).toBe(true);
  });

  it('handles duplicate prevention, transient failures + exponential retry job, and permanent failure rejection', async () => {
    const citizen = mock.seedUser('citizen', 'retry@example.com');

    // Duplicate dedupeKey suppresses second delivery
    await communicationService.dispatchEvent({
      userId: citizen.id,
      recipientEmail: citizen.email,
      category: 'system',
      type: 'dedupe_test',
      title: 'Unique Notice',
      message: 'Should only send once.',
      templateName: 'admin_announcement',
      templateData: { title: 'Unique Notice', message: 'Should only send once.' },
      dedupeKey: 'unique-event-001',
    });
    const dupRes = await communicationService.dispatchEvent({
      userId: citizen.id,
      recipientEmail: citizen.email,
      category: 'system',
      type: 'dedupe_test',
      title: 'Unique Notice',
      message: 'Should only send once.',
      templateName: 'admin_announcement',
      templateData: { title: 'Unique Notice', message: 'Should only send once.' },
      dedupeKey: 'unique-event-001',
    });
    expect(dupRes.skippedDuplicate).toBe(true);
    expect(mock.db.notification_deliveries).toHaveLength(1);

    // Transient provider outage schedules retry; retry job succeeds on recovery
    sendSpy.mockResolvedValueOnce({
      error: { message: 'Upstream gateway timeout', statusCode: 503 },
    });
    const failedDispatch = await communicationService.dispatchEvent({
      userId: citizen.id,
      recipientEmail: citizen.email,
      category: 'assessment',
      type: 'assessment_issued',
      title: 'Retryable Assessment',
      message: 'Transient failure test',
      templateName: 'tax_assessment',
      templateData: { propertyNumber: 'P-1', financialYear: '2026-2027', amount: 'INR 500' },
    });
    expect(failedDispatch.delivery?.delivery_status).toBe('retrying');
    expect(failedDispatch.delivery?.next_retry_at).toBeTruthy();

    // Fast-forward next_retry_at to now so retry job picks it up cleanly
    const rowInDb = mock.db.notification_deliveries.find(
      (d) => d.id === failedDispatch.delivery!.id,
    )!;
    rowInDb.next_retry_at = new Date(Date.now() - 1000).toISOString();

    sendSpy.mockResolvedValueOnce({ id: 'custom_recovered_01', error: null });
    const retryRun = await runEmailRetryJob();
    expect(retryRun.attempted).toBe(1);
    expect(retryRun.succeeded).toBe(1);
    expect(rowInDb.delivery_status).toBe('sent');

    // Permanent failure (HTTP 422 invalid recipient) refuses indefinite retries
    sendSpy.mockResolvedValueOnce({
      error: { message: 'Invalid recipient address', statusCode: 422 },
    });
    const permDispatch = await communicationService.dispatchEvent({
      userId: citizen.id,
      recipientEmail: 'bounced@example.com',
      category: 'system',
      type: 'notice',
      title: 'Permanent Fail',
      message: 'Permanent error test',
      templateName: 'admin_announcement',
      templateData: { title: 'Test', message: 'Permanent failure' },
    });
    expect(permDispatch.delivery?.delivery_status).toBe('permanently_failed');
  });

  it('enforces citizen notification preferences, unread counts, announcement authorization, reminder scheduling, locks & cleanup', async () => {
    const citizen = mock.seedUser('citizen', 'prefs@example.com');
    const admin = mock.seedUser('admin', 'admin-prefs@example.com');

    // Update citizen preferences: opt out of tax reminders, keep account active
    const patchPref = await request(app)
      .patch('/api/notification-preferences')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({ email_tax_reminders: false });
    expect(patchPref.status).toBe(200);
    expect(patchPref.body.data.preferences.email_tax_reminders).toBe(false);

    // Reminder event respects opt-out for email while creating in-app notification
    const reminderOptOut = await communicationService.dispatchEvent({
      userId: citizen.id,
      recipientEmail: citizen.email,
      category: 'reminder',
      type: 'upcoming_tax_due',
      title: 'Opted-Out Email Reminder',
      message: 'In-app still visible unless in_app_enabled=false.',
      templateName: 'upcoming_tax_due',
      templateData: { amount: 'INR 1000', dueDate: '2026-10-10' },
    });
    expect(reminderOptOut.notificationId).toBeTruthy();
    expect(reminderOptOut.delivery).toBeNull();

    // Unread count reflects citizen unread notifications
    const countRes = await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${citizen.token}`);
    expect(countRes.status).toBe(200);
    expect(countRes.body.data.unreadCount).toBe(1);

    // Citizen denied admin announcement endpoint
    const unauthAnn = await request(app)
      .post('/api/admin/communications/announcements')
      .set('Authorization', `Bearer ${citizen.token}`)
      .send({
        targetScope: 'all_citizens',
        type: 'system_announcement',
        title: 'Blocked',
        message: 'Unauthorized citizen attempt.',
      });
    expect(unauthAnn.status).toBe(403);

    // Multi-recipient (>5) announcement requires confirmLargeAudience: true
    for (let i = 0; i < 6; i++) {
      mock.seedUser('citizen', `mass${i}@example.com`);
    }
    const unconfirmedBroad = await request(app)
      .post('/api/admin/communications/announcements')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        targetScope: 'all_citizens',
        type: 'system_announcement',
        title: 'Important Civic Notice',
        message: 'Annual schedule update across wards.',
        confirmLargeAudience: false,
      });
    expect(unconfirmedBroad.status).toBe(400);
    expect(unconfirmedBroad.body.code).toBe('LARGE_AUDIENCE_CONFIRMATION_REQUIRED');

    const confirmedBroad = await request(app)
      .post('/api/admin/communications/announcements')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        targetScope: 'all_citizens',
        type: 'system_announcement',
        title: 'Important Civic Notice',
        message: 'Annual schedule update across wards.',
        confirmLargeAudience: true,
      });
    expect(confirmedBroad.status).toBe(201);
    expect(confirmedBroad.body.data.recipientCount).toBeGreaterThanOrEqual(7);

    // Multi-instance distributed lock blocks overlapping tax-reminder runs
    const adminClient = mock.gateway.getAdminClient();
    const locked = await notificationRepository.acquireJobLock(
      adminClient,
      'tax-reminder-job',
      'other-render-instance',
      60_000,
    );
    expect(locked).toBe(true);
    const skippedRun = await runTaxReminderJob('second-instance');
    expect(skippedRun).toEqual({ skipped: true, reason: 'lock_held' });
    await notificationRepository.releaseJobLock(adminClient, 'tax-reminder-job', 'completed', {});

    // Cleanup job purges only old read notifications
    mock.db.notifications.push({
      id: '12345678-1234-4123-8123-1234567890ab',
      user_id: citizen.id,
      type: 'old_read',
      category: 'system',
      title: 'Old Notice',
      message: 'Old read message',
      is_read: true,
      created_at: '2020-01-01T00:00:00Z',
    });
    const cleanupRes = await runNotificationCleanupJob();
    expect(cleanupRes.deletedCount).toBe(1);
  });
});
