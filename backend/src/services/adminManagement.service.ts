import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import type {
  AuthenticatedUser,
  NotificationRecord,
  PaymentRecord,
  ProfileRecord,
  PropertyRecord,
  TaxAssessmentRecord,
  UserRole,
  WardRecord,
} from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { analyticsService, invalidateAnalyticsCache } from './analytics.service.js';
import { paymentRepository } from '../repositories/payment.repository.js';
import { communicationService } from './communication.service.js';
import { randomUUID } from 'node:crypto';

export type ReportCategory =
  | 'property_registration'
  | 'citizen'
  | 'property_verification'
  | 'tax_assessment'
  | 'payment_collection'
  | 'outstanding_dues'
  | 'ward_wise'
  | 'monthly_collection'
  | 'financial_year';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function renderReportCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]!);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(',')),
  ];
  return lines.join('\n');
}

export function renderReportPdf(
  title: string,
  rows: Array<Record<string, unknown>>,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    doc.rect(0, 0, doc.page.width, 64).fill('#050706');
    doc.fillColor('#00E58A').fontSize(16).text('NIVARA · Administrative Report', 40, 18);
    doc.fillColor('#F5F7F5').fontSize(10).text(title, 40, 40);
    doc.fillColor('#929B96').fontSize(9).text(`Generated: ${new Date().toUTCString()}`, 40, 22, {
      align: 'right',
    });

    doc.moveDown(2.5);
    doc.fillColor('#111827').fontSize(9.5);

    if (rows.length === 0) {
      doc.text('No records matched the selected report filters.');
    } else {
      const headers = Object.keys(rows[0]!).slice(0, 6);
      doc.font('Helvetica-Bold').text(headers.join(' | '));
      doc.moveDown(0.4);
      doc.font('Helvetica');
      for (const row of rows.slice(0, 60)) {
        doc.text(headers.map((h) => String(row[h] ?? '—')).join(' | '));
        doc.moveDown(0.25);
      }
    }

    doc.end();
  });
}

export const adminManagementService = {
  async listUpiSubmissions(params: { page: number; limit: number; status?: string }) {
    const client = getSupabaseAdminClient();
    const result = await paymentRepository.listUpiSubmissions(client, params);
    const citizenIds = [...new Set(result.items.map((item) => item.citizen_id))];
    const assessmentIds = [...new Set(result.items.map((item) => item.assessment_id))];

    const [profiles, assessments] = await Promise.all([
      citizenIds.length
        ? client
            .from('profiles')
            .select('id, full_name, email')
            .in('id', citizenIds)
        : Promise.resolve({ data: [], error: null }),
      assessmentIds.length
        ? client
            .from('tax_assessments')
            .select('id, assessment_number, property_id, financial_year')
            .in('id', assessmentIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const propertyIds = [
      ...new Set(
        ((assessments.data ?? []) as Array<{ property_id: string }>).map((a) => a.property_id),
      ),
    ];
    const properties = propertyIds.length
      ? await client.from('properties').select('id, property_number').in('id', propertyIds)
      : { data: [], error: null };

    const profileMap = new Map((profiles.data ?? []).map((p) => [p.id, p]));
    const assessmentMap = new Map((assessments.data ?? []).map((a) => [a.id, a]));
    const propertyMap = new Map((properties.data ?? []).map((p) => [p.id, p]));

    // Keep this endpoint compatible with the regular admin payment ledger. The
    // page renders AdminPaymentRecord rows, so returning only nested citizen and
    // assessment objects makes the UPI view fail as soon as it tries to render
    // the first result.
    return {
      ...result,
      items: result.items.map((payment) => {
        const citizen = profileMap.get(payment.citizen_id);
        const assessment = assessmentMap.get(payment.assessment_id);
        return {
          ...payment,
          property_number: assessment ? (propertyMap.get(assessment.property_id)?.property_number ?? '—') : '—',
          financial_year: assessment?.financial_year ?? '—',
          citizen_name: citizen?.full_name ?? 'Citizen',
          citizen_email: citizen?.email ?? '',
          citizen: citizen ?? null,
          assessment: assessment ?? null,
        };
      }),
    };
  },

  async verifyUpiPayment(actor: AuthenticatedUser, paymentId: string) {
    const client = getSupabaseAdminClient();
    const payment = await paymentRepository.findById(client, paymentId);
    if (!payment) throw new NotFoundError('Payment submission not found');
    const assessment = await client.from('tax_assessments').select('*').eq('id', payment.assessment_id).single();
    if (assessment.error || !assessment.data) throw new NotFoundError('Assessment not found');
    const property = await client.from('properties').select('*').eq('id', assessment.data.property_id).single();
    const profile = await client.from('profiles').select('*').eq('id', payment.citizen_id).single();
    const receiptNumber = `RCPT-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const result = await paymentRepository.verifyUpi(client, { paymentId, adminId: actor.id, receiptNumber, snapshot: { platformName: 'NIVARA', citizenName: profile.data?.full_name ?? 'Citizen', citizenEmail: profile.data?.email ?? '', propertyNumber: property.data?.property_number ?? 'N/A', propertyAddress: property.data ? `${property.data.address_line}, ${property.data.city} ${property.data.postal_code}` : 'N/A', assessmentNumber: assessment.data.assessment_number, financialYear: assessment.data.financial_year, amountPaid: payment.amount, paymentReference: payment.transaction_reference, paymentMethod: 'UPI' } });
    if (!result.already_processed) {
      invalidateAnalyticsCache();
      await Promise.all([
        auditRepository.record(client, { actorId: actor.id, action: 'payment.verify_upi', entityType: 'payment', entityId: paymentId, details: { transactionReference: payment.transaction_reference, amount: payment.amount } }),
        communicationService.dispatchEvent({ userId: payment.citizen_id, recipientEmail: profile.data?.email, category: 'payment', type: 'payment_verified', title: 'UPI payment verified', message: `Your UPI payment ${payment.transaction_reference} has been verified.`, entityType: 'payment', entityId: paymentId, templateName: 'payment_confirmation', templateData: { citizenName: profile.data?.full_name ?? 'Citizen', amount: `INR ${payment.amount}`, paymentReference: payment.transaction_reference }, dedupeKey: `upi_verified:${paymentId}` }),
      ]);
    }
    return result;
  },

  async rejectUpiPayment(actor: AuthenticatedUser, paymentId: string, reason: string) {
    const client = getSupabaseAdminClient();
    const payment = await paymentRepository.rejectUpi(client, paymentId, actor.id, reason);
    if (!payment) throw new ConflictError('Payment is no longer awaiting verification');
    invalidateAnalyticsCache();
    await auditRepository.record(client, { actorId: actor.id, action: 'payment.reject_upi', entityType: 'payment', entityId: paymentId, details: { reason } });
    return payment;
  },
  async toggleCitizenStatus(
    actor: AuthenticatedUser,
    citizenId: string,
    isActive: boolean,
    ipAddress?: string | null,
  ): Promise<ProfileRecord> {
    if (citizenId === actor.id) {
      throw new BadRequestError('You cannot deactivate your own active account');
    }
    const adminClient = getSupabaseAdminClient();
    const { data, error } = await adminClient
      .from('profiles')
      .update({ is_active: isActive })
      .eq('id', citizenId)
      .select('*')
      .maybeSingle<ProfileRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to update account status');
    if (!data) throw new NotFoundError('Citizen profile not found');

    invalidateAnalyticsCache();
    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: isActive ? 'citizen.activate' : 'citizen.deactivate',
      entityType: 'profile',
      entityId: citizenId,
      details: { email: data.email, isActive },
      ipAddress,
    });

    return data;
  },

  async listPayments(params: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    provider?: string;
    from?: string;
    to?: string;
  }) {
    const adminClient = getSupabaseAdminClient();
    const start = (params.page - 1) * params.limit;

    if (!params.search) {
      let pagedQuery = adminClient
        .from('payments')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (params.status) pagedQuery = pagedQuery.eq('status', params.status);
      if (params.provider) pagedQuery = pagedQuery.eq('provider', params.provider);
      if (params.from) pagedQuery = pagedQuery.gte('created_at', `${params.from}T00:00:00.000Z`);
      if (params.to) pagedQuery = pagedQuery.lte('created_at', `${params.to}T23:59:59.999Z`);

      const payRes = await pagedQuery
        .range(start, start + params.limit - 1)
        .returns<PaymentRecord[]>();

      if (payRes.error) throw mapDatabaseError(payRes.error, 'Failed to list payments');

      const pagePayments = payRes.data ?? [];
      const assessmentIds = [...new Set(pagePayments.map((p) => p.assessment_id))];
      const citizenIds = [...new Set(pagePayments.map((p) => p.citizen_id))];

      const [assessRes, profileRes] = await Promise.all([
        assessmentIds.length
          ? adminClient
              .from('tax_assessments')
              .select('id, property_id, financial_year')
              .in('id', assessmentIds)
          : Promise.resolve({ data: [], error: null }),
        citizenIds.length
          ? adminClient.from('profiles').select('id, full_name, email').in('id', citizenIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const propertyIds = [
        ...new Set(
          ((assessRes.data ?? []) as Array<{ property_id: string }>).map((a) => a.property_id),
        ),
      ];
      const propRes = propertyIds.length
        ? await adminClient.from('properties').select('id, property_number').in('id', propertyIds)
        : { data: [], error: null };

      const assessMap = new Map(
        (
          (assessRes.data ?? []) as Array<{
            id: string;
            property_id: string;
            financial_year: string;
          }>
        ).map((a) => [a.id, a]),
      );
      const propMap = new Map(
        ((propRes.data ?? []) as Array<{ id: string; property_number: string }>).map((p) => [
          p.id,
          p.property_number,
        ]),
      );
      const userMap = new Map(
        ((profileRes.data ?? []) as Array<{ id: string; full_name: string; email: string }>).map(
          (u) => [u.id, u],
        ),
      );

      return {
        items: pagePayments.map((pay) => {
          const assess = assessMap.get(pay.assessment_id);
          const citizen = userMap.get(pay.citizen_id);
          return {
            ...pay,
            property_number: assess ? (propMap.get(assess.property_id) ?? '—') : '—',
            financial_year: assess?.financial_year ?? '—',
            citizen_name: citizen?.full_name ?? 'Citizen',
            citizen_email: citizen?.email ?? '',
          };
        }),
        total: payRes.count ?? pagePayments.length,
      };
    }

    let query = adminClient.from('payments').select('*').order('created_at', { ascending: false });

    if (params.status) query = query.eq('status', params.status);
    if (params.provider) query = query.eq('provider', params.provider);
    if (params.from) query = query.gte('created_at', `${params.from}T00:00:00.000Z`);
    if (params.to) query = query.lte('created_at', `${params.to}T23:59:59.999Z`);

    const [payRes, assessRes, propRes, profileRes] = await Promise.all([
      query.returns<PaymentRecord[]>(),
      adminClient.from('tax_assessments').select('id, property_id, financial_year'),
      adminClient.from('properties').select('id, property_number'),
      adminClient.from('profiles').select('id, full_name, email'),
    ]);

    if (payRes.error) throw mapDatabaseError(payRes.error, 'Failed to list payments');

    const assessMap = new Map(
      (
        (assessRes.data ?? []) as Array<{ id: string; property_id: string; financial_year: string }>
      ).map((a) => [a.id, a]),
    );
    const propMap = new Map(
      ((propRes.data ?? []) as Array<{ id: string; property_number: string }>).map((p) => [
        p.id,
        p.property_number,
      ]),
    );
    const userMap = new Map(
      ((profileRes.data ?? []) as Array<{ id: string; full_name: string; email: string }>).map(
        (u) => [u.id, u],
      ),
    );

    const q = params.search.toLowerCase();
    const enriched = (payRes.data ?? [])
      .map((pay) => {
        const assess = assessMap.get(pay.assessment_id);
        const citizen = userMap.get(pay.citizen_id);
        return {
          ...pay,
          property_number: assess ? (propMap.get(assess.property_id) ?? '—') : '—',
          financial_year: assess?.financial_year ?? '—',
          citizen_name: citizen?.full_name ?? 'Citizen',
          citizen_email: citizen?.email ?? '',
        };
      })
      .filter(
        (row) =>
          row.gateway_order_id.toLowerCase().includes(q) ||
          (row.gateway_payment_id ?? '').toLowerCase().includes(q) ||
          row.property_number.toLowerCase().includes(q) ||
          row.citizen_name.toLowerCase().includes(q),
      );

    return {
      items: enriched.slice(start, start + params.limit),
      total: enriched.length,
    };
  },

  async listDefaulters(params: {
    page: number;
    limit: number;
    search?: string;
    wardId?: string;
    financialYear?: string;
    minOutstanding?: number;
    minOverdueDays?: number;
  }) {
    const adminClient = getSupabaseAdminClient();
    const todayMs = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);

    const [assessRes, propRes, wardRes, profileRes] = await Promise.all([
      adminClient
        .from('tax_assessments')
        .select('*')
        .neq('status', 'cancelled')
        .neq('status', 'paid')
        .returns<TaxAssessmentRecord[]>(),
      adminClient.from('properties').select('*').returns<PropertyRecord[]>(),
      adminClient.from('wards').select('*').returns<WardRecord[]>(),
      adminClient.from('profiles').select('id, full_name, email, phone'),
    ]);

    if (assessRes.error) throw mapDatabaseError(assessRes.error, 'Failed to query defaulters');

    const propMap = new Map((propRes.data ?? []).map((p) => [p.id, p]));
    const wardMap = new Map((wardRes.data ?? []).map((w) => [w.id, w]));
    const userMap = new Map(
      (
        (profileRes.data ?? []) as Array<{
          id: string;
          full_name: string;
          email: string;
          phone: string | null;
        }>
      ).map((u) => [u.id, u]),
    );

    const defaulters = (assessRes.data ?? [])
      .filter((a) => {
        if (Number(a.outstanding_amount) <= 0) return false;
        const prop = propMap.get(a.property_id);
        const citizen = userMap.get(a.owner_id);
        if (!prop || !citizen) return false;
        return a.status === 'overdue' || a.due_date < todayStr;
      })
      .map((a) => {
        const prop = propMap.get(a.property_id)!;
        const ward = wardMap.get(prop.ward_id);
        const citizen = userMap.get(a.owner_id)!;
        const dueMs = new Date(`${a.due_date}T00:00:00Z`).getTime();
        const overdueDays = Math.max(0, Math.floor((todayMs - dueMs) / 86_400_000));
        return {
          assessment_id: a.id,
          assessment_number: a.assessment_number,
          citizen_id: citizen.id,
          citizen_name: citizen.full_name,
          citizen_email: citizen.email,
          property_id: prop.id,
          property_number: prop.property_number,
          ward_id: prop.ward_id,
          ward_name: ward ? `${ward.code} — ${ward.name}` : 'Unknown Ward',
          financial_year: a.financial_year,
          total_payable: Number(a.total_payable),
          amount_paid: Number(a.amount_paid),
          outstanding_amount: Number(a.outstanding_amount),
          due_date: a.due_date,
          overdue_days: overdueDays,
          status: a.status,
        };
      })
      .filter((row) => {
        if (params.wardId && row.ward_id !== params.wardId) return false;
        if (params.financialYear && row.financial_year !== params.financialYear) return false;
        if (params.minOutstanding !== undefined && row.outstanding_amount < params.minOutstanding)
          return false;
        if (params.minOverdueDays !== undefined && row.overdue_days < params.minOverdueDays)
          return false;
        if (params.search) {
          const q = params.search.toLowerCase();
          return (
            row.citizen_name.toLowerCase().includes(q) ||
            row.property_number.toLowerCase().includes(q) ||
            row.assessment_number.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.overdue_days - a.overdue_days);

    const start = (params.page - 1) * params.limit;
    return {
      items: defaulters.slice(start, start + params.limit),
      total: defaulters.length,
    };
  },

  async remindDefaulter(actor: AuthenticatedUser, assessmentId: string, ipAddress?: string | null) {
    const adminClient = getSupabaseAdminClient();
    const { data: assessment, error } = await adminClient
      .from('tax_assessments')
      .select('*')
      .eq('id', assessmentId)
      .maybeSingle<TaxAssessmentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load assessment');
    if (!assessment) throw new NotFoundError('Assessment not found');

    const notification = await notificationRepository.create(adminClient, {
      user_id: assessment.owner_id,
      type: 'payment_reminder',
      title: 'Overdue Tax Payment Reminder',
      message: `Assessment ${assessment.assessment_number} (FY ${assessment.financial_year}) has an outstanding balance of INR ${Number(assessment.outstanding_amount).toFixed(2)} (due ${assessment.due_date}).`,
      entity_type: 'tax_assessment',
      entity_id: assessment.id,
    });

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'defaulter.remind',
      entityType: 'tax_assessment',
      entityId: assessmentId,
      details: { citizenId: assessment.owner_id, outstanding: assessment.outstanding_amount },
      ipAddress,
    });

    return notification;
  },

  async listWardsWithStats() {
    return analyticsService.getWardBreakdown();
  },

  async createWard(
    actor: AuthenticatedUser,
    input: { code: string; name: string; zone: string; isActive: boolean },
    ipAddress?: string | null,
  ): Promise<WardRecord> {
    const adminClient = getSupabaseAdminClient();
    const { data, error } = await adminClient
      .from('wards')
      .insert({
        code: input.code,
        name: input.name,
        zone: input.zone,
        is_active: input.isActive,
      })
      .select('*')
      .single<WardRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to create ward');

    invalidateAnalyticsCache();
    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'ward.create',
      entityType: 'ward',
      entityId: data.id,
      details: { code: data.code, name: data.name },
      ipAddress,
    });

    return data;
  },

  async updateWard(
    actor: AuthenticatedUser,
    wardId: string,
    input: { code?: string; name?: string; zone?: string; isActive?: boolean },
    ipAddress?: string | null,
  ): Promise<WardRecord> {
    const adminClient = getSupabaseAdminClient();
    const patch: Record<string, unknown> = {};
    if (input.code !== undefined) patch.code = input.code;
    if (input.name !== undefined) patch.name = input.name;
    if (input.zone !== undefined) patch.zone = input.zone;
    if (input.isActive !== undefined) patch.is_active = input.isActive;

    const { data, error } = await adminClient
      .from('wards')
      .update(patch)
      .eq('id', wardId)
      .select('*')
      .maybeSingle<WardRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to update ward');
    if (!data) throw new NotFoundError('Ward not found');

    invalidateAnalyticsCache();
    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'ward.update',
      entityType: 'ward',
      entityId: wardId,
      details: patch,
      ipAddress,
    });

    return data;
  },

  async deleteWard(
    actor: AuthenticatedUser,
    wardId: string,
    ipAddress?: string | null,
  ): Promise<void> {
    const adminClient = getSupabaseAdminClient();
    const { count, error: refErr } = await adminClient
      .from('properties')
      .select('id', { count: 'exact', head: true })
      .eq('ward_id', wardId);

    if (refErr) throw mapDatabaseError(refErr, 'Failed to check ward references');
    if ((count ?? 0) > 0) {
      throw new ConflictError('Cannot delete a ward referenced by existing properties');
    }

    const { data: deletedRows, error } = await adminClient
      .from('wards')
      .delete()
      .eq('id', wardId)
      .select('id');
    if (error) throw mapDatabaseError(error, 'Failed to delete ward');
    if (!deletedRows || deletedRows.length === 0) {
      throw new NotFoundError('Ward not found');
    }

    invalidateAnalyticsCache();
    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'ward.delete',
      entityType: 'ward',
      entityId: wardId,
      ipAddress,
    });
  },

  async generateReport(params: {
    category: ReportCategory;
    from?: string;
    to?: string;
    wardId?: string;
    financialYear?: string;
    search?: string;
  }): Promise<Array<Record<string, unknown>>> {
    const adminClient = getSupabaseAdminClient();
    const term = params.search?.toLowerCase();

    if (params.category === 'ward_wise') {
      const wards = await analyticsService.getWardBreakdown({ from: params.from, to: params.to });
      return wards
        .filter((w) => !params.wardId || w.wardId === params.wardId)
        .filter(
          (w) =>
            !term ||
            w.wardName.toLowerCase().includes(term) ||
            w.wardCode.toLowerCase().includes(term),
        )
        .map((w) => ({
          WardCode: w.wardCode,
          WardName: w.wardName,
          Zone: w.zone,
          Properties: w.propertyCount,
          AssessedINR: w.totalAssessed,
          CollectedINR: w.totalCollected,
          OutstandingINR: w.outstandingDues,
        }));
    }

    if (params.category === 'monthly_collection') {
      const trends = await analyticsService.getMonthlyCollections({
        from: params.from,
        to: params.to,
      });
      return trends.map((t) => ({
        Month: t.month,
        Transactions: t.transactionCount,
        TotalCollectedINR: t.totalCollected,
      }));
    }

    if (params.category === 'citizen') {
      const { data, error } = await adminClient
        .from('profiles')
        .select('*')
        .eq('role', 'citizen')
        .returns<ProfileRecord[]>();
      if (error) throw mapDatabaseError(error, 'Failed to build citizen report');
      return (data ?? [])
        .filter(
          (c) =>
            !term ||
            c.full_name.toLowerCase().includes(term) ||
            c.email.toLowerCase().includes(term),
        )
        .map((c) => ({
          Name: c.full_name,
          Email: c.email,
          Phone: c.phone ?? '—',
          Active: c.is_active ? 'Active' : 'Inactive',
          Registered: c.created_at.slice(0, 10),
        }));
    }

    if (
      params.category === 'property_registration' ||
      params.category === 'property_verification'
    ) {
      const { data, error } = await adminClient
        .from('properties')
        .select('*')
        .eq('is_archived', false)
        .returns<PropertyRecord[]>();
      if (error) throw mapDatabaseError(error, 'Failed to build property report');
      return (data ?? [])
        .filter((p) => !params.wardId || p.ward_id === params.wardId)
        .filter(
          (p) =>
            !term ||
            p.property_number.toLowerCase().includes(term) ||
            p.address_line.toLowerCase().includes(term),
        )
        .map((p) => ({
          PropertyNumber: p.property_number,
          Type: p.property_type,
          Usage: p.usage_category,
          BuiltUpSqFt: p.built_up_area_sqft,
          VerificationStatus: p.verification_status,
          RegisteredDate: p.created_at.slice(0, 10),
        }));
    }

    if (params.category === 'payment_collection') {
      const res = await this.listPayments({
        page: 1,
        limit: 500,
        search: params.search,
        status: 'verified',
        from: params.from,
        to: params.to,
      });
      return res.items.map((p) => ({
        Reference: p.gateway_payment_id ?? p.gateway_order_id,
        Citizen: p.citizen_name,
        PropertyNumber: p.property_number,
        FinancialYear: p.financial_year,
        AmountINR: p.amount,
        Mode: p.is_simulated ? 'Simulated' : p.provider,
        VerifiedDate: (p.verified_at ?? p.created_at).slice(0, 10),
      }));
    }

    // tax_assessment, outstanding_dues, financial_year
    const { data: assessData, error: assessErr } = await adminClient
      .from('tax_assessments')
      .select('*')
      .neq('status', 'cancelled')
      .returns<TaxAssessmentRecord[]>();
    if (assessErr) throw mapDatabaseError(assessErr, 'Failed to build assessment report');

    let rows = (assessData ?? []).filter((a) => {
      if (params.financialYear && a.financial_year !== params.financialYear) return false;
      if (params.category === 'outstanding_dues' && Number(a.outstanding_amount) <= 0) return false;
      if (term && !a.assessment_number.toLowerCase().includes(term)) return false;
      return true;
    });

    if (params.category === 'financial_year') {
      const grouped = new Map<
        string,
        { count: number; assessed: number; paid: number; outstanding: number }
      >();
      for (const a of rows) {
        const entry = grouped.get(a.financial_year) ?? {
          count: 0,
          assessed: 0,
          paid: 0,
          outstanding: 0,
        };
        entry.count += 1;
        entry.assessed += Number(a.total_payable);
        entry.paid += Number(a.amount_paid);
        entry.outstanding += Number(a.outstanding_amount);
        grouped.set(a.financial_year, entry);
      }
      return Array.from(grouped.entries()).map(([fy, val]) => ({
        FinancialYear: fy,
        Assessments: val.count,
        TotalAssessedINR: Number(val.assessed.toFixed(2)),
        TotalPaidINR: Number(val.paid.toFixed(2)),
        OutstandingINR: Number(val.outstanding.toFixed(2)),
      }));
    }

    rows = rows.slice(0, 500);
    return rows.map((a) => ({
      AssessmentNumber: a.assessment_number,
      FinancialYear: a.financial_year,
      TotalPayableINR: a.total_payable,
      PaidINR: a.amount_paid,
      OutstandingINR: a.outstanding_amount,
      DueDate: a.due_date,
      Status: a.status,
    }));
  },

  async listSystemNotifications(params: { page: number; limit: number; type?: string }) {
    const adminClient = getSupabaseAdminClient();
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    let query = adminClient
      .from('notifications')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (params.type) query = query.eq('type', params.type);
    const { data, error, count } = await query.returns<NotificationRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to list notifications');
    return { items: data ?? [], total: count ?? 0 };
  },

  async sendAdminNotification(
    actor: AuthenticatedUser,
    input: {
      targetScope: 'user' | 'ward' | 'all_citizens';
      userId?: string;
      wardId?: string;
      type: string;
      title: string;
      message: string;
    },
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    let recipientIds: string[] = [];

    if (input.targetScope === 'user') {
      if (!input.userId) throw new BadRequestError('userId is required for user-targeted notices');
      recipientIds = [input.userId];
    } else if (input.targetScope === 'ward') {
      if (!input.wardId) throw new BadRequestError('wardId is required for ward-targeted notices');
      const { data: props, error } = await adminClient
        .from('properties')
        .select('owner_id')
        .eq('ward_id', input.wardId)
        .eq('is_archived', false);
      if (error) throw mapDatabaseError(error, 'Failed to resolve ward recipients');
      recipientIds = Array.from(
        new Set(((props ?? []) as Array<{ owner_id: string }>).map((p) => p.owner_id)),
      );
    } else {
      const { data: citizens, error } = await adminClient
        .from('profiles')
        .select('id')
        .eq('role', 'citizen')
        .eq('is_active', true);
      if (error) throw mapDatabaseError(error, 'Failed to resolve citizen recipients');
      recipientIds = ((citizens ?? []) as Array<{ id: string }>).map((c) => c.id);
    }

    if (recipientIds.length === 0) {
      return { sentCount: 0 };
    }

    const rows = recipientIds.map((userId) => ({
      user_id: userId,
      type: input.type,
      title: input.title,
      message: input.message,
    }));

    const { error: insertErr } = await adminClient.from('notifications').insert(rows);
    if (insertErr) throw mapDatabaseError(insertErr, 'Failed to dispatch notifications');

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'notification.dispatch',
      entityType: 'notification',
      entityId: input.targetScope,
      details: { targetScope: input.targetScope, sentCount: rows.length, type: input.type },
      ipAddress,
    });

    return { sentCount: rows.length };
  },

  async getSettings() {
    const adminClient = getSupabaseAdminClient();
    const { data, error } = await adminClient.from('system_settings').select('*');
    if (error) throw mapDatabaseError(error, 'Failed to load system settings');

    const map = new Map(
      ((data ?? []) as Array<{ key: string; value: Record<string, unknown> }>).map((r) => [
        r.key,
        r.value,
      ]),
    );
    const saved = map.get('platform_config') ?? {};

    return {
      platformName: String(saved.platformName ?? 'NIVARA — Digital Property Tax Management System'),
      supportEmail: String(saved.supportEmail ?? ''),
      activeFinancialYear: String(saved.activeFinancialYear ?? '2026-2027'),
      defaultDueDays: Number(saved.defaultDueDays ?? 90),
      remindersEnabled: Boolean(saved.remindersEnabled ?? true),
      simulatedPaymentsBanner: Boolean(saved.simulatedPaymentsBanner ?? true),
      environment: env.NODE_ENV,
      simulatedPaymentsEnabled: env.ENABLE_SIMULATED_PAYMENTS,
      razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
    };
  },

  async updateSettings(
    actor: AuthenticatedUser,
    input: Record<string, unknown>,
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    const current = await this.getSettings();
    const merged = {
      platformName: input.platformName ?? current.platformName,
      supportEmail: input.supportEmail ?? current.supportEmail,
      activeFinancialYear: input.activeFinancialYear ?? current.activeFinancialYear,
      defaultDueDays: input.defaultDueDays ?? current.defaultDueDays,
      remindersEnabled: input.remindersEnabled ?? current.remindersEnabled,
      simulatedPaymentsBanner: input.simulatedPaymentsBanner ?? current.simulatedPaymentsBanner,
    };

    const { error } = await adminClient.from('system_settings').upsert({
      key: 'platform_config',
      value: merged,
      updated_by: actor.id,
      updated_at: new Date().toISOString(),
    });
    if (error) throw mapDatabaseError(error, 'Failed to save system settings');

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'settings.update',
      entityType: 'system_settings',
      entityId: 'platform_config',
      details: merged,
      ipAddress,
    });

    return { ...current, ...merged };
  },

  async listUsersForSuperAdmin() {
    const adminClient = getSupabaseAdminClient();
    const { data, error } = await adminClient
      .from('profiles')
      .select('id, email, full_name, phone, role, is_active, created_at')
      .order('created_at', { ascending: false })
      .returns<
        Array<
          Pick<
            ProfileRecord,
            'id' | 'email' | 'full_name' | 'phone' | 'role' | 'is_active' | 'created_at'
          >
        >
      >();

    if (error) throw mapDatabaseError(error, 'Failed to load user directory');
    return data ?? [];
  },

  async updateUserRole(
    actor: AuthenticatedUser,
    targetUserId: string,
    role: UserRole,
    ipAddress?: string | null,
  ) {
    if (targetUserId === actor.id) {
      throw new BadRequestError('Super Admin cannot modify their own role');
    }
    const adminClient = getSupabaseAdminClient();
    const { data, error } = await adminClient
      .from('profiles')
      .update({ role })
      .eq('id', targetUserId)
      .select('id, email, full_name, role, is_active')
      .maybeSingle<Pick<ProfileRecord, 'id' | 'email' | 'full_name' | 'role' | 'is_active'>>();

    if (error) throw mapDatabaseError(error, 'Failed to update user role');
    if (!data) throw new NotFoundError('User profile not found');

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'user.role_update',
      entityType: 'profile',
      entityId: targetUserId,
      details: { newRole: role, email: data.email },
      ipAddress,
    });

    return data;
  },
};
