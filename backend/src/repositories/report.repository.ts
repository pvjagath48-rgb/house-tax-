import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReportJobRecord, ReportJobStatus, ReportOutputFormat } from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';

export const reportRepository = {
  async createJob(
    client: SupabaseClient,
    input: {
      report_type: string;
      requested_by: string;
      filters: Record<string, unknown>;
      output_format: ReportOutputFormat;
      status: ReportJobStatus;
    },
  ): Promise<ReportJobRecord> {
    const { data, error } = await client
      .from('report_jobs')
      .insert({
        report_type: input.report_type,
        requested_by: input.requested_by,
        filters: input.filters,
        output_format: input.output_format,
        status: input.status,
        record_count: 0,
      })
      .select('*')
      .single<ReportJobRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to create report job');
    return data;
  },

  async updateJob(
    client: SupabaseClient,
    jobId: string,
    patch: Partial<
      Pick<
        ReportJobRecord,
        | 'status'
        | 'file_path'
        | 'file_name'
        | 'mime_type'
        | 'file_size_bytes'
        | 'record_count'
        | 'error_message'
        | 'completed_at'
        | 'expires_at'
      >
    >,
  ): Promise<ReportJobRecord> {
    const { data, error } = await client
      .from('report_jobs')
      .update(patch)
      .eq('id', jobId)
      .select('*')
      .single<ReportJobRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to update report job');
    return data;
  },

  async findJobById(client: SupabaseClient, jobId: string): Promise<ReportJobRecord | null> {
    const { data, error } = await client
      .from('report_jobs')
      .select('*')
      .eq('id', jobId)
      .maybeSingle<ReportJobRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load report job');
    return data;
  },

  async listJobs(
    client: SupabaseClient,
    params: {
      page: number;
      limit: number;
      reportType?: string;
      status?: ReportJobStatus;
      format?: ReportOutputFormat;
    },
  ): Promise<{ items: ReportJobRecord[]; total: number }> {
    let query = client
      .from('report_jobs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (params.reportType) query = query.eq('report_type', params.reportType);
    if (params.status) query = query.eq('status', params.status);
    if (params.format) query = query.eq('output_format', params.format);

    const from = (params.page - 1) * params.limit;
    const to = from + params.limit - 1;
    const { data, error, count } = await query.range(from, to).returns<ReportJobRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to list report jobs');
    return { items: data ?? [], total: count ?? 0 };
  },

  async deleteJob(client: SupabaseClient, jobId: string): Promise<void> {
    const { error } = await client.from('report_jobs').delete().eq('id', jobId);
    if (error) throw mapDatabaseError(error, 'Failed to delete report job');
  },

  async listExpiredJobs(client: SupabaseClient, nowIso: string): Promise<ReportJobRecord[]> {
    const { data, error } = await client
      .from('report_jobs')
      .select('*')
      .lt('expires_at', nowIso)
      .returns<ReportJobRecord[]>();

    if (error) throw mapDatabaseError(error, 'Failed to list expired report jobs');
    return data ?? [];
  },
};
