import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReceiptRecord } from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';

export const receiptRepository = {
  async listForCitizen(
    client: SupabaseClient,
    citizenId: string,
    params: { page: number; limit: number },
  ): Promise<{ items: ReceiptRecord[]; total: number }> {
    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;

    const { data, error, count } = await client
      .from('receipts')
      .select('*', { count: 'exact' })
      .eq('citizen_id', citizenId)
      .order('created_at', { ascending: false })
      .range(from, to)
      .returns<ReceiptRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to load receipts');
    return { items: data ?? [], total: count ?? 0 };
  },

  async findById(client: SupabaseClient, id: string): Promise<ReceiptRecord | null> {
    const { data, error } = await client
      .from('receipts')
      .select('*')
      .eq('id', id)
      .maybeSingle<ReceiptRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load receipt');
    return data;
  },

  async findByPaymentId(client: SupabaseClient, paymentId: string): Promise<ReceiptRecord | null> {
    const { data, error } = await client
      .from('receipts')
      .select('*')
      .eq('payment_id', paymentId)
      .maybeSingle<ReceiptRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load receipt by payment');
    return data;
  },
};
