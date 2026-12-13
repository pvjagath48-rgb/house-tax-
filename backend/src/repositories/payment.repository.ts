import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { PaymentRecord, PaymentWebhookEventRecord } from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';

export const paymentRepository = {
  async createUpiSubmission(client: SupabaseClient, input: Record<string, unknown>): Promise<PaymentRecord> {
    const { data, error } = await client.from('payments').insert({
      ...input,
      provider: 'upi_qr',
      is_simulated: false,
      gateway_mode: 'live',
      gateway_order_id: `NIVARA-UPI-${randomUUID()}`,
      status: 'pending_verification',
      submitted_at: new Date().toISOString(),
    }).select('*').single<PaymentRecord>();
    if (error) throw mapDatabaseError(error, 'Failed to submit UPI payment details');
    return data;
  },

  async listUpiSubmissions(client: SupabaseClient, params: { page: number; limit: number; status?: string }) {
    const from = (params.page - 1) * params.limit;
    let query = client.from('payments').select('*', { count: 'exact' }).eq('provider', 'upi_qr').order('submitted_at', { ascending: false }).range(from, from + params.limit - 1);
    if (params.status) query = query.eq('status', params.status);
    const { data, error, count } = await query.returns<PaymentRecord[]>();
    if (error) throw mapDatabaseError(error, 'Failed to load UPI payment submissions');
    return { items: data ?? [], total: count ?? 0 };
  },

  async rejectUpi(client: SupabaseClient, id: string, adminId: string, reason: string) {
    const { data, error } = await client.from('payments').update({ status: 'rejected', rejection_reason: reason, rejected_by: adminId, rejected_at: new Date().toISOString() }).eq('id', id).eq('provider', 'upi_qr').eq('status', 'pending_verification').select('*').maybeSingle<PaymentRecord>();
    if (error) throw mapDatabaseError(error, 'Failed to reject UPI payment');
    return data;
  },

  async verifyUpi(client: SupabaseClient, params: { paymentId: string; adminId: string; receiptNumber: string; snapshot: Record<string, unknown> }) {
    const { data, error } = await client.rpc('verify_upi_payment', { p_payment_id: params.paymentId, p_admin_id: params.adminId, p_receipt_number: params.receiptNumber, p_receipt_snapshot: params.snapshot });
    if (error) throw mapDatabaseError(error, 'Failed to verify UPI payment');
    return (Array.isArray(data) ? data[0] : data) as { payment_id: string; receipt_id: string; already_processed: boolean };
  },
  async findByIdempotencyKey(
    client: SupabaseClient,
    idempotencyKey: string,
  ): Promise<PaymentRecord | null> {
    const { data, error } = await client
      .from('payments')
      .select('*')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle<PaymentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to lookup payment idempotency key');
    return data;
  },

  async findById(client: SupabaseClient, id: string): Promise<PaymentRecord | null> {
    const { data, error } = await client
      .from('payments')
      .select('*')
      .eq('id', id)
      .maybeSingle<PaymentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load payment record');
    return data;
  },

  async findByGatewayOrderId(
    client: SupabaseClient,
    gatewayOrderId: string,
  ): Promise<PaymentRecord | null> {
    const { data, error } = await client
      .from('payments')
      .select('*')
      .eq('gateway_order_id', gatewayOrderId)
      .maybeSingle<PaymentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load payment by gateway order ID');
    return data;
  },

  async create(
    client: SupabaseClient,
    input: {
      assessment_id: string;
      citizen_id: string;
      idempotency_key: string;
      provider: 'razorpay' | 'simulated';
      gateway_mode: 'test' | 'live' | 'simulated';
      is_simulated: boolean;
      gateway_order_id: string;
      amount: number;
      currency: string;
    },
  ): Promise<PaymentRecord> {
    const { data, error } = await client
      .from('payments')
      .insert({
        ...input,
        status: 'created',
      })
      .select('*')
      .single<PaymentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to record payment order');
    return data;
  },

  async listForCitizen(
    client: SupabaseClient,
    citizenId: string,
    params: { page: number; limit: number },
  ): Promise<{ items: PaymentRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    const { data, error, count } = await client
      .from('payments')
      .select('*', { count: 'exact' })
      .eq('citizen_id', citizenId)
      .order('created_at', { ascending: false })
      .range(from, to)
      .returns<PaymentRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to load payment history');
    return { items: data ?? [], total: count ?? 0 };
  },

  async markFailed(client: SupabaseClient, paymentId: string, reason: string): Promise<void> {
    const { error } = await client
      .from('payments')
      .update({ status: 'failed', failure_reason: reason })
      .eq('id', paymentId)
      .neq('status', 'verified');

    if (error) throw mapDatabaseError(error, 'Failed to update payment failure state');
  },

  async markWebhookVerified(client: SupabaseClient, paymentId: string): Promise<void> {
    const { error } = await client
      .from('payments')
      .update({ webhook_verified_at: new Date().toISOString() })
      .eq('id', paymentId);

    if (error) throw mapDatabaseError(error, 'Failed to stamp webhook verification timestamp');
  },

  async findWebhookEvent(
    client: SupabaseClient,
    eventId: string,
  ): Promise<PaymentWebhookEventRecord | null> {
    const { data, error } = await client
      .from('payment_webhook_events')
      .select('*')
      .eq('event_id', eventId)
      .maybeSingle<PaymentWebhookEventRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to inspect webhook event log');
    return data;
  },

  async recordWebhookEvent(
    client: SupabaseClient,
    input: {
      event_id: string;
      event_type: string;
      gateway_order_id?: string | null;
      gateway_payment_id?: string | null;
      payload: Record<string, unknown>;
    },
  ): Promise<void> {
    const { error } = await client.from('payment_webhook_events').insert({
      event_id: input.event_id,
      event_type: input.event_type,
      gateway_order_id: input.gateway_order_id ?? null,
      gateway_payment_id: input.gateway_payment_id ?? null,
      payload: input.payload,
    });

    if (error) throw mapDatabaseError(error, 'Failed to record webhook event');
  },

  async finalizeVerified(
    client: SupabaseClient,
    params: {
      paymentId: string;
      gatewayPaymentId: string;
      gatewaySignature: string;
      paymentMethod: string;
      receiptNumber: string;
      receiptSnapshot: Record<string, unknown>;
    },
  ): Promise<{
    payment_id: string;
    receipt_id: string;
    assessment_id: string;
    already_processed: boolean;
  }> {
    const { data, error } = await client.rpc('finalize_verified_payment', {
      p_payment_id: params.paymentId,
      p_gateway_payment_id: params.gatewayPaymentId,
      p_gateway_signature: params.gatewaySignature,
      p_payment_method: params.paymentMethod,
      p_receipt_number: params.receiptNumber,
      p_receipt_snapshot: params.receiptSnapshot,
    });

    if (error) throw mapDatabaseError(error, 'Failed to finalize verified payment');
    const row = Array.isArray(data) ? data[0] : data;
    return row;
  },
};
