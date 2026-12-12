import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseGateway } from '../../src/config/supabase.js';

export interface InMemoryTables {
  profiles: Array<Record<string, unknown>>;
  wards: Array<Record<string, unknown>>;
  properties: Array<Record<string, unknown>>;
  property_documents: Array<Record<string, unknown>>;
  tax_rules: Array<Record<string, unknown>>;
  tax_assessments: Array<Record<string, unknown>>;
  tax_assessment_items: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
  receipts: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  admin_activity_logs: Array<Record<string, unknown>>;
  system_settings: Array<Record<string, unknown>>;
  payment_webhook_events: Array<Record<string, unknown>>;
  notification_deliveries: Array<Record<string, unknown>>;
  notification_preferences: Array<Record<string, unknown>>;
  job_locks: Array<Record<string, unknown>>;
  payment_refunds: Array<Record<string, unknown>>;
  report_jobs: Array<Record<string, unknown>>;
}

export function createMockSupabaseEnvironment() {
  const db: InMemoryTables = {
    profiles: [],
    wards: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        code: 'WARD-01',
        name: 'Central Civic',
        zone: 'Central',
        is_active: true,
      },
    ],
    properties: [],
    property_documents: [],
    tax_rules: [],
    tax_assessments: [],
    tax_assessment_items: [],
    payments: [],
    receipts: [],
    notifications: [],
    admin_activity_logs: [],
    system_settings: [],
    payment_webhook_events: [],
    notification_deliveries: [],
    notification_preferences: [],
    job_locks: [],
    payment_refunds: [],
    report_jobs: [],
  };

  const storageBlobs = new Map<string, Buffer>();

  const tokens = new Map<string, { id: string; email: string }>();
  const passwords = new Map<string, string>();

  class QueryBuilder {
    private filters: Array<(row: Record<string, unknown>) => boolean> = [];
    private pendingInsert: Array<Record<string, unknown>> | null = null;
    private pendingUpdate: Record<string, unknown> | null = null;
    private isDelete = false;
    private rangeBounds: [number, number] | null = null;
    private wantCount = false;
    private headOnly = false;
    private orderBy: { col: string; asc: boolean } | null = null;

    constructor(private table: keyof InMemoryTables) {}

    select(_cols?: string, opts?: { count?: 'exact'; head?: boolean }) {
      if (opts?.count === 'exact') this.wantCount = true;
      if (opts?.head) this.headOnly = true;
      return this;
    }

    insert(rows: Record<string, unknown> | Array<Record<string, unknown>>) {
      const list = Array.isArray(rows) ? rows : [rows];
      this.pendingInsert = list.map((r) => ({
        id: (r.id as string | undefined) ?? randomUUID(),
        created_at: (r.created_at as string | undefined) ?? new Date().toISOString(),
        updated_at: (r.updated_at as string | undefined) ?? new Date().toISOString(),
        ...r,
      }));
      db[this.table].push(...this.pendingInsert);
      return this;
    }

    upsert(rows: Record<string, unknown> | Array<Record<string, unknown>>) {
      const list = Array.isArray(rows) ? rows : [rows];
      const inserted: Array<Record<string, unknown>> = [];
      for (const r of list) {
        const conflictKey =
          'key' in r
            ? 'key'
            : 'user_id' in r && this.table === 'notification_preferences'
              ? 'user_id'
              : 'job_name' in r
                ? 'job_name'
                : 'id';
        const existing = db[this.table].find((row) => row[conflictKey] === r[conflictKey]);
        if (existing) {
          Object.assign(existing, r, { updated_at: new Date().toISOString() });
          inserted.push(existing);
        } else {
          const created = {
            id: (r.id as string | undefined) ?? randomUUID(),
            created_at: (r.created_at as string | undefined) ?? new Date().toISOString(),
            updated_at: (r.updated_at as string | undefined) ?? new Date().toISOString(),
            ...r,
          };
          db[this.table].push(created);
          inserted.push(created);
        }
      }
      this.pendingInsert = inserted;
      return this;
    }

    update(patch: Record<string, unknown>) {
      this.pendingUpdate = { ...patch, updated_at: new Date().toISOString() };
      return this;
    }

    delete() {
      this.isDelete = true;
      return this;
    }

    eq(col: string, val: unknown) {
      this.filters.push((row) => row[col] === val);
      return this;
    }

    neq(col: string, val: unknown) {
      this.filters.push((row) => row[col] !== val);
      return this;
    }

    lte(col: string, val: unknown) {
      this.filters.push((row) => String(row[col] ?? '') <= String(val));
      return this;
    }

    gte(col: string, val: unknown) {
      this.filters.push((row) => String(row[col] ?? '') >= String(val));
      return this;
    }

    lt(col: string, val: unknown) {
      this.filters.push((row) => String(row[col] ?? '') < String(val));
      return this;
    }

    in(col: string, vals: unknown[]) {
      const set = new Set(vals);
      this.filters.push((row) => set.has(row[col]));
      return this;
    }

    ilike(col: string, pattern: string) {
      const needle = pattern.replace(/%/g, '').toLowerCase();
      this.filters.push((row) => String(row[col] ?? '').toLowerCase().includes(needle));
      return this;
    }

    or(expr: string) {
      const clauses = expr.split(',').map((part) => part.trim());
      this.filters.push((row) =>
        clauses.some((clause) => {
          const [col, op, ...rest] = clause.split('.');
          const val = rest.join('.');
          if (!col || !op) return false;
          if (op === 'ilike') {
            const needle = val.replace(/%/g, '').toLowerCase();
            return String(row[col] ?? '').toLowerCase().includes(needle);
          }
          if (op === 'eq') {
            return String(row[col] ?? '') === val;
          }
          return false;
        }),
      );
      return this;
    }

    order(col: string, opts?: { ascending?: boolean }) {
      this.orderBy = { col, asc: opts?.ascending ?? true };
      return this;
    }

    range(from: number, to: number) {
      this.rangeBounds = [from, to];
      return this;
    }

    private execute() {
      if (this.pendingInsert) {
        return { data: this.pendingInsert, error: null, count: this.pendingInsert.length };
      }

      const rows = db[this.table];
      let matched = rows.filter((row) => this.filters.every((fn) => fn(row)));

      if (this.pendingUpdate) {
        matched.forEach((row) => Object.assign(row, this.pendingUpdate));
      }

      if (this.isDelete) {
        const ids = new Set(matched.map((r) => r.id));
        db[this.table] = rows.filter((r) => !ids.has(r.id));
      }

      if (this.orderBy) {
        const { col, asc } = this.orderBy;
        matched = [...matched].sort((a, b) =>
          asc
            ? String(a[col] ?? '').localeCompare(String(b[col] ?? ''))
            : String(b[col] ?? '').localeCompare(String(a[col] ?? '')),
        );
      }

      const total = matched.length;
      if (this.rangeBounds) {
        matched = matched.slice(this.rangeBounds[0], this.rangeBounds[1] + 1);
      }

      return {
        data: this.headOnly ? null : matched,
        error: null,
        count: this.wantCount ? total : null,
      };
    }

    async single<T>() {
      const res = this.execute();
      const first = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
      if (!first) {
        return { data: null as T, error: { code: 'PGRST116', message: 'Not found' } };
      }
      return { data: first as T, error: null };
    }

    async maybeSingle<T>() {
      const res = this.execute();
      const first = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
      return { data: first as T | null, error: null };
    }

    async returns<T>() {
      return this.execute() as { data: T; error: null; count: number | null };
    }

    then<TResult1 = unknown, TResult2 = never>(
      onfulfilled?:
        | ((value: {
            data: unknown;
            error: null;
            count: number | null;
          }) => TResult1 | PromiseLike<TResult1>)
        | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ) {
      return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
    }
  }

  const client = {
    from: (table: keyof InMemoryTables) => new QueryBuilder(table),
    storage: {
      from: (bucket = 'default') => ({
        upload: async (path: string, data: Buffer | Uint8Array) => {
          storageBlobs.set(`${bucket}/${path}`, Buffer.from(data));
          return { data: { path }, error: null };
        },
        download: async (path: string) => {
          const buf = storageBlobs.get(`${bucket}/${path}`);
          if (!buf) return { data: null, error: { message: 'Object not found' } };
          return { data: new Blob([buf]), error: null };
        },
        createSignedUrl: async (path: string, ttl: number) => ({
          data: { signedUrl: `https://storage.local/signed/${bucket}/${path}?ttl=${ttl}` },
          error: null,
        }),
        remove: async (paths: string[]) => {
          for (const p of paths) storageBlobs.delete(`${bucket}/${p}`);
          return { data: [], error: null };
        },
      }),
    },
    rpc: async (fnName: string, args: Record<string, unknown>) => {
      if (fnName !== 'finalize_verified_payment') {
        return { data: null, error: { message: 'Unknown RPC' } };
      }
      const payment = db.payments.find((p) => p.id === args.p_payment_id);
      if (!payment) return { data: null, error: { message: 'Payment not found' } };

      if (payment.status === 'verified') {
        const existingReceipt = db.receipts.find((r) => r.payment_id === payment.id);
        return {
          data: [
            {
              payment_id: payment.id,
              receipt_id: existingReceipt?.id ?? null,
              assessment_id: payment.assessment_id,
              already_processed: true,
            },
          ],
          error: null,
        };
      }

      const assessment = db.tax_assessments.find((a) => a.id === payment.assessment_id);
      if (!assessment) return { data: null, error: { message: 'Assessment not found' } };

      const newPaid = Number(assessment.amount_paid) + Number(payment.amount);
      const newOutstanding = Math.max(0, Number(assessment.total_payable) - newPaid);
      assessment.amount_paid = newPaid;
      assessment.outstanding_amount = newOutstanding;
      assessment.status = newOutstanding === 0 ? 'paid' : 'partially_paid';

      payment.status = 'verified';
      payment.gateway_payment_id = args.p_gateway_payment_id;
      payment.gateway_signature = args.p_gateway_signature;
      payment.payment_method = args.p_payment_method;
      payment.verified_at = new Date().toISOString();

      const receiptId = randomUUID();
      db.receipts.push({
        id: receiptId,
        receipt_number: args.p_receipt_number,
        payment_id: payment.id,
        assessment_id: assessment.id,
        property_id: assessment.property_id,
        citizen_id: payment.citizen_id,
        financial_year: assessment.financial_year,
        amount_paid: payment.amount,
        payment_date: payment.verified_at,
        payment_reference: args.p_gateway_payment_id,
        transaction_status: 'verified',
        is_simulated: payment.is_simulated,
        receipt_snapshot: args.p_receipt_snapshot,
        created_at: payment.verified_at,
      });

      return {
        data: [
          {
            payment_id: payment.id,
            receipt_id: receiptId,
            assessment_id: assessment.id,
            already_processed: false,
          },
        ],
        error: null,
      };
    },
    auth: {
      getUser: async (token: string) => {
        if (token === 'expired-token') {
          return { data: { user: null }, error: { message: 'Token expired' } };
        }
        const entry = tokens.get(token);
        if (!entry) {
          return { data: { user: null }, error: { message: 'Invalid JWT' } };
        }
        return { data: { user: { id: entry.id, email: entry.email } }, error: null };
      },
      admin: {
        createUser: async ({
          email,
          password,
          email_confirm,
          user_metadata,
        }: {
          email: string;
          password: string;
          email_confirm?: boolean;
          user_metadata?: Record<string, string>;
        }) => {
          if (db.profiles.some((profile) => profile.email === email)) {
            return {
              data: { user: null },
              error: { code: 'email_exists', message: 'User already registered' },
            };
          }
          const id = randomUUID();
          const profile = {
            id,
            email,
            full_name: user_metadata?.full_name ?? 'Citizen',
            phone: user_metadata?.phone ?? null,
            address: user_metadata?.address ?? null,
            role: 'citizen',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          db.profiles.push(profile);
          passwords.set(id, password);
          return {
            data: {
              user: {
                id,
                email,
                email_confirmed_at: email_confirm ? new Date().toISOString() : null,
              },
            },
            error: null,
          };
        },
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        const profile = db.profiles.find((p) => p.email === email);
        if (!profile || password !== passwords.get(String(profile.id))) {
          return { data: { user: null, session: null }, error: { message: 'Invalid login' } };
        }
        const token = `tok-${profile.id}`;
        tokens.set(token, { id: String(profile.id), email });
        return {
          data: {
            user: { id: profile.id, email },
            session: {
              access_token: token,
              refresh_token: `ref-${profile.id}`,
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              token_type: 'bearer',
            },
          },
          error: null,
        };
      },
      refreshSession: async ({ refresh_token }: { refresh_token: string }) => {
        if (!refresh_token.startsWith('ref-')) {
          return { data: { user: null, session: null }, error: { message: 'Invalid refresh' } };
        }
        const userId = refresh_token.slice(4);
        const profile = db.profiles.find((p) => p.id === userId);
        if (!profile)
          return { data: { user: null, session: null }, error: { message: 'Missing user' } };
        const newTok = `tok-${userId}`;
        tokens.set(newTok, { id: userId, email: String(profile.email) });
        return {
          data: {
            user: { id: userId, email: profile.email },
            session: {
              access_token: newTok,
              refresh_token: `ref-${userId}`,
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              token_type: 'bearer',
            },
          },
          error: null,
        };
      },
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({ error: null }),
      updateUser: async () => ({ error: null }),
    },
  } as unknown as SupabaseClient;

  const gateway: SupabaseGateway = {
    getAnonClient: () => client,
    getUserClient: () => client,
    getAdminClient: () => client,
  };

  function seedUser(role: 'citizen' | 'admin' | 'super_admin', email: string) {
    const id = randomUUID();
    const token = `tok-${id}`;
    db.profiles.push({
      id,
      email,
      full_name: `${role} User`,
      phone: '+91 9876543210',
      address: '100 Civic Way',
      role,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    tokens.set(token, { id, email });
    return { id, email, token };
  }

  return { db, gateway, seedUser };
}
