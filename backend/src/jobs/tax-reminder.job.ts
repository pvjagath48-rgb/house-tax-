import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import type { PropertyRecord, TaxAssessmentRecord } from '../types/domain.js';
import { communicationService } from '../services/communication.service.js';

export async function runTaxReminderJob(instanceId = `inst-${randomUUID().slice(0, 8)}`) {
  const adminClient = getSupabaseAdminClient();
  const acquired = await notificationRepository.acquireJobLock(
    adminClient,
    'tax-reminder-job',
    instanceId,
    300_000,
  );
  if (!acquired) {
    return { skipped: true, reason: 'lock_held' as const };
  }

  let sent = 0;
  let evaluated = 0;

  try {
    const { data: settingsRows } = await adminClient.from('system_settings').select('*');
    const platformConfig = (
      (settingsRows ?? []) as Array<{ key: string; value: Record<string, unknown> }>
    ).find((r) => r.key === 'platform_config')?.value;

    if (platformConfig && platformConfig.remindersEnabled === false) {
      await notificationRepository.releaseJobLock(adminClient, 'tax-reminder-job', 'completed', {
        skipped: 'reminders_disabled',
      });
      return { skipped: true, reason: 'reminders_disabled' as const };
    }

    const [assessRes, propRes, profileRes] = await Promise.all([
      adminClient
        .from('tax_assessments')
        .select('*')
        .neq('status', 'cancelled')
        .neq('status', 'paid')
        .returns<TaxAssessmentRecord[]>(),
      adminClient.from('properties').select('*').returns<PropertyRecord[]>(),
      adminClient.from('profiles').select('id, full_name, email, is_active'),
    ]);

    const propMap = new Map((propRes.data ?? []).map((p) => [p.id, p]));
    const userMap = new Map(
      (
        (profileRes.data ?? []) as Array<{
          id: string;
          full_name: string;
          email: string;
          is_active: boolean;
        }>
      ).map((u) => [u.id, u]),
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
    const upcomingWindowDays = env.TAX_REMINDER_UPCOMING_DAYS;

    for (const assessment of assessRes.data ?? []) {
      const outstanding = Number(assessment.outstanding_amount);
      if (outstanding <= 0) continue;

      const citizen = userMap.get(assessment.owner_id);
      const prop = propMap.get(assessment.property_id);
      if (!citizen || !citizen.is_active || !prop) continue;

      evaluated += 1;
      const dueMs = new Date(`${assessment.due_date}T00:00:00Z`).getTime();
      const daysUntilDue = Math.round((dueMs - todayMs) / 86_400_000);

      if (daysUntilDue === 0) {
        const res = await communicationService.dispatchEvent({
          userId: citizen.id,
          recipientEmail: citizen.email,
          category: 'reminder',
          type: 'tax_due_today',
          title: `Property Tax Due Today (${prop.property_number})`,
          message: `Assessment ${assessment.assessment_number} for FY ${assessment.financial_year} has INR ${outstanding.toFixed(2)} due today (${assessment.due_date}).`,
          entityType: 'tax_assessment',
          entityId: assessment.id,
          templateName: 'upcoming_tax_due',
          templateData: {
            citizenName: citizen.full_name,
            propertyNumber: prop.property_number,
            assessmentNumber: assessment.assessment_number,
            financialYear: assessment.financial_year,
            amount: `INR ${outstanding.toFixed(2)}`,
            dueDate: assessment.due_date,
          },
          dedupeKey: `rem:due_today:${assessment.id}:${todayStr}`,
        });
        if (!res.skippedDuplicate) sent += 1;
      } else if (daysUntilDue > 0 && daysUntilDue <= upcomingWindowDays) {
        const res = await communicationService.dispatchEvent({
          userId: citizen.id,
          recipientEmail: citizen.email,
          category: 'reminder',
          type: 'upcoming_tax_due',
          title: `Upcoming Property Tax Due (${prop.property_number})`,
          message: `INR ${outstanding.toFixed(2)} for FY ${assessment.financial_year} is due in ${daysUntilDue} day(s) on ${assessment.due_date}.`,
          entityType: 'tax_assessment',
          entityId: assessment.id,
          templateName: 'upcoming_tax_due',
          templateData: {
            citizenName: citizen.full_name,
            propertyNumber: prop.property_number,
            assessmentNumber: assessment.assessment_number,
            financialYear: assessment.financial_year,
            amount: `INR ${outstanding.toFixed(2)}`,
            dueDate: assessment.due_date,
          },
          dedupeKey: `rem:upcoming:${assessment.id}:${todayStr}`,
        });
        if (!res.skippedDuplicate) sent += 1;
      } else if (daysUntilDue < 0) {
        const res = await communicationService.dispatchEvent({
          userId: citizen.id,
          recipientEmail: citizen.email,
          category: 'reminder',
          type: 'overdue_tax_reminder',
          title: `Overdue Tax Reminder (${prop.property_number})`,
          message: `Assessment ${assessment.assessment_number} has INR ${outstanding.toFixed(2)} overdue since ${assessment.due_date}.`,
          entityType: 'tax_assessment',
          entityId: assessment.id,
          templateName: 'overdue_tax_reminder',
          templateData: {
            citizenName: citizen.full_name,
            propertyNumber: prop.property_number,
            assessmentNumber: assessment.assessment_number,
            financialYear: assessment.financial_year,
            amount: `INR ${outstanding.toFixed(2)}`,
            dueDate: assessment.due_date,
          },
          dedupeKey: `rem:overdue:${assessment.id}:${todayStr}`,
        });
        if (!res.skippedDuplicate) sent += 1;
      }
    }

    const summary = { evaluated, sent, executedAt: new Date().toISOString() };
    await notificationRepository.releaseJobLock(
      adminClient,
      'tax-reminder-job',
      'completed',
      summary,
    );
    logger.info(summary, 'Tax reminder job completed');
    return { skipped: false, ...summary };
  } catch (err) {
    await notificationRepository.releaseJobLock(adminClient, 'tax-reminder-job', 'failed', {
      error: err instanceof Error ? err.message : 'Job failure',
    });
    logger.error(
      { error: err instanceof Error ? err.message : 'Job failure' },
      'Tax reminder job failed',
    );
    throw err;
  }
}
