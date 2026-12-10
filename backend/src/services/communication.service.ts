import { env, getEmailConfigStatus } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { profileRepository } from '../repositories/profile.repository.js';
import type {
  AuthenticatedUser,
  DeliveryStatus,
  NotificationCategory,
  NotificationDeliveryRecord,
} from '../types/domain.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { emailProvider } from './emailProvider.js';
import {
  EMAIL_TEMPLATE_CATALOG,
  type EmailTemplateName,
  renderEmailTemplate,
} from './emailTemplates.js';

export interface DispatchEventInput {
  userId: string;
  recipientEmail?: string;
  category: NotificationCategory;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  templateName: EmailTemplateName;
  templateData: Record<string, unknown>;
  dedupeKey?: string;
  essentialAccountNotice?: boolean;
  sendEmail?: boolean;
}

function isEmailAllowedByPreference(
  category: NotificationCategory,
  essentialAccountNotice: boolean | undefined,
  prefs: Awaited<ReturnType<typeof notificationRepository.getPreferences>>,
): boolean {
  if (essentialAccountNotice || category === 'account') return true;
  switch (category) {
    case 'property':
      return prefs.email_property_updates;
    case 'assessment':
      return prefs.email_assessment_updates;
    case 'payment':
      return prefs.email_payment_updates;
    case 'reminder':
      return prefs.email_tax_reminders;
    case 'system':
      return prefs.email_announcements;
    default:
      return true;
  }
}

function computeNextRetryIso(nextRetryCount: number): string {
  const backoffMinutes = Math.pow(2, nextRetryCount) * 5;
  return new Date(Date.now() + backoffMinutes * 60_000).toISOString();
}

export const communicationService = {
  getEmailConfig() {
    const status = getEmailConfigStatus(env);
    return {
      ...status,
      retryPolicy: {
        maxRetries: 3,
        exponentialBackoffMinutes: [5, 10, 20],
      },
    };
  },

  async dispatchEvent(input: DispatchEventInput): Promise<{
    notificationId: string | null;
    delivery: NotificationDeliveryRecord | null;
    skippedDuplicate?: boolean;
  }> {
    const adminClient = getSupabaseAdminClient();

    try {
      const prefs = await notificationRepository.getPreferences(adminClient, input.userId);
      const profile =
        input.recipientEmail === undefined
          ? await profileRepository.findById(adminClient, input.userId)
          : null;

      const recipientEmail = input.recipientEmail ?? profile?.email ?? '';
      const citizenName =
        String(input.templateData.citizenName ?? '').trim() || profile?.full_name || 'Citizen';

      let notificationId: string | null = null;
      if (prefs.in_app_enabled || input.essentialAccountNotice || input.category === 'account') {
        const createdNotif = await notificationRepository.create(adminClient, {
          user_id: input.userId,
          type: input.type,
          category: input.category,
          title: input.title,
          message: input.message,
          entity_type: input.entityType ?? null,
          entity_id: input.entityId ?? null,
          dedupe_key: input.dedupeKey ? `inapp:${input.dedupeKey}` : null,
        });
        notificationId = createdNotif.id;
      }

      const shouldSendEmail =
        (input.sendEmail ?? true) &&
        Boolean(recipientEmail) &&
        isEmailAllowedByPreference(input.category, input.essentialAccountNotice, prefs);

      if (!shouldSendEmail) {
        return { notificationId, delivery: null };
      }

      const emailDedupeKey = input.dedupeKey ? `email:${input.dedupeKey}` : null;
      if (emailDedupeKey) {
        const existing = await notificationRepository.findDeliveryByDedupeKey(
          adminClient,
          emailDedupeKey,
        );
        if (existing) {
          return { notificationId, delivery: existing, skippedDuplicate: true };
        }
      }

      const { appBaseUrl } = getEmailConfigStatus(env);
      const rendered = renderEmailTemplate(
        input.templateName,
        { citizenName, ...input.templateData },
        appBaseUrl,
      );

      const deliveryRow = await notificationRepository.createDelivery(adminClient, {
        notification_id: notificationId,
        user_id: input.userId,
        channel: 'email',
        category: input.category,
        recipient_email: recipientEmail,
        template_name: input.templateName,
        subject: rendered.subject,
        delivery_status: 'queued',
        provider: getEmailConfigStatus(env).liveDeliveryActive ? 'resend' : 'dev_log',
        dedupe_key: emailDedupeKey,
        payload: { citizenName, ...input.templateData },
      });

      const sendRes = await emailProvider.sendEmail({
        to: recipientEmail,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });

      if (sendRes.success) {
        const updated = await notificationRepository.updateDelivery(adminClient, deliveryRow.id, {
          delivery_status: 'sent',
          provider: sendRes.provider,
          provider_reference: sendRes.providerReference ?? null,
          sent_at: new Date().toISOString(),
        });
        return { notificationId, delivery: updated };
      }

      const isPermanent = Boolean(sendRes.permanentFailure);
      const updated = await notificationRepository.updateDelivery(adminClient, deliveryRow.id, {
        delivery_status: isPermanent ? 'permanently_failed' : 'retrying',
        error_category: sendRes.errorCategory ?? 'unknown',
        error_message: sendRes.errorMessage ?? 'Delivery failed',
        next_retry_at: isPermanent ? null : computeNextRetryIso(1),
      });

      return { notificationId, delivery: updated };
    } catch (err) {
      // Never allow notification/email failure to break payments, registrations, or approvals
      logger.error(
        {
          eventType: input.type,
          category: input.category,
          errorMessage: err instanceof Error ? err.message : 'Notification dispatch failure',
        },
        'Non-blocking communication dispatch error',
      );
      return { notificationId: null, delivery: null };
    }
  },

  async attemptDeliveryRetry(delivery: NotificationDeliveryRecord) {
    const adminClient = getSupabaseAdminClient();
    if (
      delivery.delivery_status === 'sent' ||
      delivery.delivery_status === 'permanently_failed' ||
      delivery.retry_count >= delivery.max_retries
    ) {
      return delivery;
    }

    const { appBaseUrl } = getEmailConfigStatus(env);
    const rendered = renderEmailTemplate(
      delivery.template_name as EmailTemplateName,
      delivery.payload,
      appBaseUrl,
    );

    const sendRes = await emailProvider.sendEmail({
      to: delivery.recipient_email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    const nextCount = delivery.retry_count + 1;
    if (sendRes.success) {
      return notificationRepository.updateDelivery(adminClient, delivery.id, {
        delivery_status: 'sent',
        provider: sendRes.provider,
        provider_reference: sendRes.providerReference ?? null,
        retry_count: nextCount,
        next_retry_at: null,
        error_category: null,
        error_message: null,
        sent_at: new Date().toISOString(),
      });
    }

    const exhausted = Boolean(sendRes.permanentFailure) || nextCount >= delivery.max_retries;
    return notificationRepository.updateDelivery(adminClient, delivery.id, {
      delivery_status: exhausted ? 'permanently_failed' : 'retrying',
      retry_count: nextCount,
      next_retry_at: exhausted ? null : computeNextRetryIso(nextCount + 1),
      error_category: sendRes.errorCategory ?? 'unknown',
      error_message: sendRes.errorMessage ?? 'Retry failed',
    });
  },

  async listDeliveries(params: {
    page: number;
    limit: number;
    category?: NotificationCategory;
    status?: DeliveryStatus;
    search?: string;
    from?: string;
    to?: string;
  }) {
    const adminClient = getSupabaseAdminClient();
    return notificationRepository.listDeliveries(adminClient, params);
  },

  async getDeliveryDetail(deliveryId: string) {
    const adminClient = getSupabaseAdminClient();
    const record = await notificationRepository.findDeliveryById(adminClient, deliveryId);
    if (!record) throw new NotFoundError('Communication delivery record not found');
    return record;
  },

  async adminRetryDelivery(
    actor: AuthenticatedUser,
    deliveryId: string,
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    const existing = await notificationRepository.findDeliveryById(adminClient, deliveryId);
    if (!existing) throw new NotFoundError('Communication record not found');
    if (existing.delivery_status === 'sent') {
      throw new BadRequestError('This email delivery has already succeeded', 'ALREADY_SENT');
    }
    if (existing.delivery_status === 'permanently_failed') {
      throw new BadRequestError(
        'Permanently failed deliveries cannot be retried',
        'PERMANENT_DELIVERY_FAILURE',
      );
    }

    const updated = await this.attemptDeliveryRetry(existing);

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'communication.retry',
      entityType: 'notification_delivery',
      entityId: deliveryId,
      details: {
        templateName: existing.template_name,
        resultStatus: updated.delivery_status,
        retryCount: updated.retry_count,
      },
      ipAddress,
    });

    return updated;
  },

  async sendAdminAnnouncement(
    actor: AuthenticatedUser,
    input: {
      targetScope: 'user' | 'ward' | 'all_citizens';
      userId?: string;
      wardId?: string;
      type: 'system_announcement' | 'property_notice' | 'payment_reminder';
      title: string;
      message: string;
      confirmLargeAudience?: boolean;
    },
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    let targets: Array<{ id: string; email: string; full_name: string }> = [];

    if (input.targetScope === 'user') {
      if (!input.userId) throw new BadRequestError('userId is required for user scope');
      const profile = await profileRepository.findById(adminClient, input.userId);
      if (!profile) throw new NotFoundError('Target citizen profile not found');
      targets = [{ id: profile.id, email: profile.email, full_name: profile.full_name }];
    } else if (input.targetScope === 'ward') {
      if (!input.wardId) throw new BadRequestError('wardId is required for ward scope');
      const [{ data: props }, { data: profiles }] = await Promise.all([
        adminClient.from('properties').select('owner_id').eq('ward_id', input.wardId),
        adminClient.from('profiles').select('id, email, full_name').eq('is_active', true),
      ]);
      const ownerIds = new Set(
        ((props ?? []) as Array<{ owner_id: string }>).map((p) => p.owner_id),
      );
      targets = (
        (profiles ?? []) as Array<{ id: string; email: string; full_name: string }>
      ).filter((u) => ownerIds.has(u.id));
    } else {
      const { data: profiles } = await adminClient
        .from('profiles')
        .select('id, email, full_name')
        .eq('role', 'citizen')
        .eq('is_active', true);
      targets = (profiles ?? []) as Array<{ id: string; email: string; full_name: string }>;
    }

    if (targets.length === 0) {
      throw new BadRequestError('No active matching recipients found for this announcement scope');
    }

    if (targets.length > 5 && !input.confirmLargeAudience) {
      throw new BadRequestError(
        `Large audience (${targets.length} recipients) requires explicit confirmation (confirmLargeAudience: true)`,
        'LARGE_AUDIENCE_CONFIRMATION_REQUIRED',
      );
    }

    const category: NotificationCategory =
      input.type === 'payment_reminder'
        ? 'reminder'
        : input.type === 'property_notice'
          ? 'property'
          : 'system';

    const templateName: EmailTemplateName =
      input.type === 'payment_reminder' ? 'upcoming_tax_due' : 'admin_announcement';

    let deliveredCount = 0;
    for (const target of targets) {
      const res = await this.dispatchEvent({
        userId: target.id,
        recipientEmail: target.email,
        category,
        type: input.type,
        title: input.title,
        message: input.message,
        entityType: 'announcement',
        templateName,
        templateData: {
          citizenName: target.full_name,
          title: input.title,
          message: input.message,
        },
      });
      if (res.notificationId || res.delivery) deliveredCount += 1;
    }

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'communication.announcement',
      entityType: 'notification',
      entityId: input.targetScope,
      details: {
        targetScope: input.targetScope,
        recipientCount: targets.length,
        deliveredCount,
        type: input.type,
      },
      ipAddress,
    });

    return { recipientCount: targets.length, deliveredCount };
  },

  listTemplates() {
    return EMAIL_TEMPLATE_CATALOG;
  },

  previewTemplate(templateName: EmailTemplateName) {
    const def = EMAIL_TEMPLATE_CATALOG.find((t) => t.name === templateName);
    if (!def) throw new NotFoundError('Email template not found');
    const { appBaseUrl } = getEmailConfigStatus(env);
    const sampleData: Record<string, unknown> = {
      citizenName: 'Ananya Rao',
      propertyNumber: 'NIV-2026-SAMPLE01',
      assessmentNumber: 'ASSESS-2026-SAMPLE01',
      financialYear: '2026-2027',
      amount: 'INR 4,680.00',
      dueDate: '2026-09-30',
      reason: 'Supporting ownership deed scan is partially illegible; please upload a clear PDF.',
      paymentReference: 'pay_RZP_SAMPLE123',
      receiptNumber: 'RCPT-2026-SAMPLE01',
      title: 'Annual Property Tax Rebate Window',
      message: 'Early assessment settlement rebates remain active until the end of the quarter.',
    };
    return {
      template: def,
      rendered: renderEmailTemplate(templateName, sampleData, appBaseUrl),
    };
  },
};
