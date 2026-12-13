import { randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { getSupabaseAdminClient, getSupabaseAnonClient } from '../config/supabase.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { taxRepository } from '../repositories/tax.repository.js';
import { calculateAssessmentAmounts } from '../services/tax.service.js';
import type {
  CalculationMethod,
  NotificationCategory,
  PropertyRecord,
  PropertyType,
  TaxRuleRecord,
  UsageCategory,
} from '../types/domain.js';

const FINANCIAL_YEAR = '2026-2027';
const DEMO_PREFIX = 'NIVARA-DEMO-2026';

interface DemoCitizenSpec {
  readonly key: 'rahul' | 'ananya' | 'arjun' | 'priya' | 'kiran';
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly wardCode: 'WARD-01' | 'WARD-02' | 'WARD-03' | 'WARD-04';
}

interface DemoRuleSpec {
  readonly ruleName: string;
  readonly propertyType: PropertyType;
  readonly usageCategory: UsageCategory;
  readonly calculationMethod: CalculationMethod;
  readonly baseRatePerSqft: number;
  readonly landRatePerSqft: number;
  readonly fixedCharge: number;
  readonly rebatePercent: number;
  readonly penaltyPercent: number;
  readonly dueDateDays: number;
}

type DemoPaymentPlan =
  | {
      kind: 'full';
      paymentMethod: string;
      paidAtIso: string;
    }
  | {
      kind: 'partial';
      fraction: number;
      paymentMethod: string;
      paidAtIso: string;
    }
  | {
      kind: 'pending';
      paymentMethod: string;
      createdAtIso: string;
    }
  | {
      kind: 'overdue';
      dueDate: string;
    };

interface DemoPropertySpec {
  readonly citizenKey: DemoCitizenSpec['key'];
  readonly propertyNumber: string;
  readonly propertyName: string;
  readonly addressLine: string;
  readonly city: string;
  readonly postalCode: string;
  readonly wardCode: 'WARD-01' | 'WARD-02' | 'WARD-03' | 'WARD-04';
  readonly propertyType: PropertyType;
  readonly usageCategory: UsageCategory;
  readonly builtUpAreaSqft: number;
  readonly landAreaSqft: number;
  readonly floors: number;
  readonly constructionYear: number;
  readonly createdAtIso: string;
  readonly verifiedAtIso: string;
  readonly assessCreatedAtIso: string;
  readonly dueDate: string;
  readonly applyRebate: boolean;
  readonly applyPenalty: boolean;
  readonly paymentPlan: DemoPaymentPlan;
}

const DEMO_CITIZENS: readonly DemoCitizenSpec[] = [
  {
    key: 'rahul',
    name: 'Rahul Kumar',
    email: 'rahul.demo@example.com',
    phone: '+91 90000 10001',
    address: '#14, 4th Cross, Saraswathipuram, Mysuru, Karnataka 570009',
    wardCode: 'WARD-01',
  },
  {
    key: 'ananya',
    name: 'Ananya Sharma',
    email: 'ananya.demo@example.com',
    phone: '+91 90000 10002',
    address: '#28, 2nd Main, Kuvempunagar 2nd Stage, Mysuru, Karnataka 570023',
    wardCode: 'WARD-03',
  },
  {
    key: 'arjun',
    name: 'Arjun Gowda',
    email: 'arjun.demo@example.com',
    phone: '+91 90000 10003',
    address: '#9, Temple Road, V.V. Mohalla, Mysuru, Karnataka 570002',
    wardCode: 'WARD-02',
  },
  {
    key: 'priya',
    name: 'Priya Shetty',
    email: 'priya.demo@example.com',
    phone: '+91 90000 10004',
    address: '#52, High Tension Double Road, Vijayanagar 1st Stage, Mysuru, Karnataka 570017',
    wardCode: 'WARD-04',
  },
  {
    key: 'kiran',
    name: 'Kiran Kumar',
    email: 'kiran.demo@example.com',
    phone: '+91 90000 10005',
    address: '#19, Sayyaji Rao Road, Mandi Mohalla, Mysuru, Karnataka 570001',
    wardCode: 'WARD-01',
  },
] as const;

const DEMO_RULES: readonly DemoRuleSpec[] = [
  {
    ruleName: 'Residential Self-Occupied Rate (FY 2026-27)',
    propertyType: 'residential',
    usageCategory: 'self_occupied',
    calculationMethod: 'area_rate',
    baseRatePerSqft: 3.0,
    landRatePerSqft: 0.6,
    fixedCharge: 0,
    rebatePercent: 5,
    penaltyPercent: 10,
    dueDateDays: 90,
  },
  {
    ruleName: 'Residential Rented Rate (FY 2026-27)',
    propertyType: 'residential',
    usageCategory: 'rented',
    calculationMethod: 'area_rate',
    baseRatePerSqft: 4.5,
    landRatePerSqft: 0.9,
    fixedCharge: 0,
    rebatePercent: 5,
    penaltyPercent: 10,
    dueDateDays: 90,
  },
  {
    ruleName: 'Commercial Self-Use Hybrid Rate (FY 2026-27)',
    propertyType: 'commercial',
    usageCategory: 'commercial',
    calculationMethod: 'hybrid',
    baseRatePerSqft: 6.5,
    landRatePerSqft: 1.25,
    fixedCharge: 1200,
    rebatePercent: 5,
    penaltyPercent: 10,
    dueDateDays: 90,
  },
  {
    ruleName: 'Commercial Rented Hybrid Rate (FY 2026-27)',
    propertyType: 'commercial',
    usageCategory: 'rented',
    calculationMethod: 'hybrid',
    baseRatePerSqft: 7.5,
    landRatePerSqft: 1.5,
    fixedCharge: 1000,
    rebatePercent: 5,
    penaltyPercent: 10,
    dueDateDays: 90,
  },
  {
    ruleName: 'Mixed-Use Rented Hybrid Rate (FY 2026-27)',
    propertyType: 'mixed_use',
    usageCategory: 'rented',
    calculationMethod: 'hybrid',
    baseRatePerSqft: 5.2,
    landRatePerSqft: 1.0,
    fixedCharge: 750,
    rebatePercent: 5,
    penaltyPercent: 10,
    dueDateDays: 90,
  },
] as const;

const DEMO_PROPERTIES: readonly DemoPropertySpec[] = [
  {
    citizenKey: 'rahul',
    propertyNumber: 'DEMO-ACCT-2026-RD-01',
    propertyName: 'Saraswathipuram Heritage Residence',
    addressLine: '14, 4th Cross, Saraswathipuram',
    city: 'Mysuru',
    postalCode: '570009',
    wardCode: 'WARD-01',
    propertyType: 'residential',
    usageCategory: 'self_occupied',
    builtUpAreaSqft: 1200,
    landAreaSqft: 1500,
    floors: 2,
    constructionYear: 2016,
    createdAtIso: '2026-04-06T09:15:00.000Z',
    verifiedAtIso: '2026-04-08T11:30:00.000Z',
    assessCreatedAtIso: '2026-04-10T10:00:00.000Z',
    dueDate: '2027-01-31',
    applyRebate: true,
    applyPenalty: false,
    paymentPlan: {
      kind: 'full',
      paymentMethod: 'simulated_upi',
      paidAtIso: '2026-05-14T10:20:00.000Z',
    },
  },
  {
    citizenKey: 'rahul',
    propertyNumber: 'DEMO-ACCT-2026-RD-02',
    propertyName: 'Hebbal Metro Arcade',
    addressLine: '44, Industrial Ring Road, Hebbal',
    city: 'Mysuru',
    postalCode: '570016',
    wardCode: 'WARD-02',
    propertyType: 'commercial',
    usageCategory: 'rented',
    builtUpAreaSqft: 2400,
    landAreaSqft: 3000,
    floors: 2,
    constructionYear: 2014,
    createdAtIso: '2026-04-12T14:00:00.000Z',
    verifiedAtIso: '2026-04-14T16:10:00.000Z',
    assessCreatedAtIso: '2026-04-16T09:30:00.000Z',
    dueDate: '2027-02-15',
    applyRebate: false,
    applyPenalty: false,
    paymentPlan: {
      kind: 'partial',
      fraction: 0.5,
      paymentMethod: 'simulated_netbanking',
      paidAtIso: '2026-07-19T14:45:00.000Z',
    },
  },
  {
    citizenKey: 'ananya',
    propertyNumber: 'DEMO-ACCT-2026-AD-01',
    propertyName: 'Kuvempunagar Courtyard Home',
    addressLine: '28, 2nd Main, Kuvempunagar 2nd Stage',
    city: 'Mysuru',
    postalCode: '570023',
    wardCode: 'WARD-03',
    propertyType: 'residential',
    usageCategory: 'self_occupied',
    builtUpAreaSqft: 1000,
    landAreaSqft: 1400,
    floors: 1,
    constructionYear: 2019,
    createdAtIso: '2026-05-03T10:00:00.000Z',
    verifiedAtIso: '2026-05-05T15:00:00.000Z',
    assessCreatedAtIso: '2026-05-08T11:00:00.000Z',
    dueDate: '2026-12-28',
    applyRebate: false,
    applyPenalty: false,
    paymentPlan: {
      kind: 'pending',
      paymentMethod: 'simulated_upi',
      createdAtIso: '2026-11-28T09:10:00.000Z',
    },
  },
  {
    citizenKey: 'ananya',
    propertyNumber: 'DEMO-ACCT-2026-AD-02',
    propertyName: 'Jayanagar Corner Plazas',
    addressLine: '21, 14th Cross, Jayanagar',
    city: 'Mysuru',
    postalCode: '570014',
    wardCode: 'WARD-04',
    propertyType: 'mixed_use',
    usageCategory: 'rented',
    builtUpAreaSqft: 1800,
    landAreaSqft: 2200,
    floors: 2,
    constructionYear: 2015,
    createdAtIso: '2026-05-11T09:40:00.000Z',
    verifiedAtIso: '2026-05-13T12:20:00.000Z',
    assessCreatedAtIso: '2026-05-15T10:15:00.000Z',
    dueDate: '2027-02-28',
    applyRebate: false,
    applyPenalty: false,
    paymentPlan: {
      kind: 'partial',
      fraction: 0.4,
      paymentMethod: 'simulated_card',
      paidAtIso: '2026-08-22T11:05:00.000Z',
    },
  },
  {
    citizenKey: 'arjun',
    propertyNumber: 'DEMO-ACCT-2026-AG-01',
    propertyName: 'Vidyaranyapuram Garden Villa',
    addressLine: '5, 7th Cross, Vidyaranyapuram',
    city: 'Mysuru',
    postalCode: '570008',
    wardCode: 'WARD-01',
    propertyType: 'residential',
    usageCategory: 'rented',
    builtUpAreaSqft: 1450,
    landAreaSqft: 1800,
    floors: 2,
    constructionYear: 2014,
    createdAtIso: '2026-06-04T08:30:00.000Z',
    verifiedAtIso: '2026-06-06T14:00:00.000Z',
    assessCreatedAtIso: '2026-06-09T09:45:00.000Z',
    dueDate: '2027-01-20',
    applyRebate: false,
    applyPenalty: false,
    paymentPlan: {
      kind: 'pending',
      paymentMethod: 'simulated_netbanking',
      createdAtIso: '2026-12-01T12:30:00.000Z',
    },
  },
  {
    citizenKey: 'arjun',
    propertyNumber: 'DEMO-ACCT-2026-AG-02',
    propertyName: 'Hootagalli Business Hub',
    addressLine: '17, Belavadi Industrial Estate, Hootagalli',
    city: 'Mysuru',
    postalCode: '570018',
    wardCode: 'WARD-02',
    propertyType: 'commercial',
    usageCategory: 'commercial',
    builtUpAreaSqft: 3000,
    landAreaSqft: 4000,
    floors: 3,
    constructionYear: 2012,
    createdAtIso: '2026-06-14T11:00:00.000Z',
    verifiedAtIso: '2026-06-16T16:40:00.000Z',
    assessCreatedAtIso: '2026-06-18T10:30:00.000Z',
    dueDate: '2027-01-31',
    applyRebate: false,
    applyPenalty: false,
    paymentPlan: {
      kind: 'full',
      paymentMethod: 'simulated_netbanking',
      paidAtIso: '2026-09-12T15:30:00.000Z',
    },
  },
  {
    citizenKey: 'priya',
    propertyNumber: 'DEMO-ACCT-2026-PD-01',
    propertyName: 'Gokulam Parkview House',
    addressLine: '31, Contour Road, Gokulam 3rd Stage',
    city: 'Mysuru',
    postalCode: '570002',
    wardCode: 'WARD-03',
    propertyType: 'residential',
    usageCategory: 'self_occupied',
    builtUpAreaSqft: 1100,
    landAreaSqft: 1500,
    floors: 2,
    constructionYear: 2020,
    createdAtIso: '2026-07-02T09:10:00.000Z',
    verifiedAtIso: '2026-07-04T13:45:00.000Z',
    assessCreatedAtIso: '2026-07-06T10:00:00.000Z',
    dueDate: '2027-01-31',
    applyRebate: true,
    applyPenalty: false,
    paymentPlan: {
      kind: 'full',
      paymentMethod: 'simulated_upi',
      paidAtIso: '2026-10-08T11:15:00.000Z',
    },
  },
  {
    citizenKey: 'priya',
    propertyNumber: 'DEMO-ACCT-2026-PD-02',
    propertyName: 'Vijayanagar Trade Square',
    addressLine: '52, High Tension Double Road, Vijayanagar 1st Stage',
    city: 'Mysuru',
    postalCode: '570017',
    wardCode: 'WARD-04',
    propertyType: 'commercial',
    usageCategory: 'commercial',
    builtUpAreaSqft: 1600,
    landAreaSqft: 2000,
    floors: 2,
    constructionYear: 2017,
    createdAtIso: '2026-06-20T10:00:00.000Z',
    verifiedAtIso: '2026-06-23T12:15:00.000Z',
    assessCreatedAtIso: '2026-07-01T10:00:00.000Z',
    dueDate: '2026-09-30',
    applyRebate: false,
    applyPenalty: true,
    paymentPlan: {
      kind: 'overdue',
      dueDate: '2026-09-30',
    },
  },
  {
    citizenKey: 'kiran',
    propertyNumber: 'DEMO-ACCT-2026-KD-01',
    propertyName: 'Chamundipuram Terraces',
    addressLine: '19, Palace Road Extension, Chamundipuram',
    city: 'Mysuru',
    postalCode: '570004',
    wardCode: 'WARD-03',
    propertyType: 'residential',
    usageCategory: 'self_occupied',
    builtUpAreaSqft: 1250,
    landAreaSqft: 1600,
    floors: 2,
    constructionYear: 2018,
    createdAtIso: '2026-08-05T10:25:00.000Z',
    verifiedAtIso: '2026-08-07T15:30:00.000Z',
    assessCreatedAtIso: '2026-08-10T09:50:00.000Z',
    dueDate: '2027-01-10',
    applyRebate: false,
    applyPenalty: false,
    paymentPlan: {
      kind: 'pending',
      paymentMethod: 'simulated_card',
      createdAtIso: '2026-12-03T16:20:00.000Z',
    },
  },
  {
    citizenKey: 'kiran',
    propertyNumber: 'DEMO-ACCT-2026-KD-02',
    propertyName: 'Hunsur Road Mixed Galleria',
    addressLine: '3, B.M. Habitat Lane, Hunsur Road',
    city: 'Mysuru',
    postalCode: '570012',
    wardCode: 'WARD-02',
    propertyType: 'mixed_use',
    usageCategory: 'rented',
    builtUpAreaSqft: 2000,
    landAreaSqft: 2500,
    floors: 3,
    constructionYear: 2015,
    createdAtIso: '2026-08-14T11:45:00.000Z',
    verifiedAtIso: '2026-08-16T14:20:00.000Z',
    assessCreatedAtIso: '2026-08-19T10:10:00.000Z',
    dueDate: '2027-02-15',
    applyRebate: false,
    applyPenalty: false,
    paymentPlan: {
      kind: 'full',
      paymentMethod: 'simulated_upi',
      paidAtIso: '2026-11-11T09:40:00.000Z',
    },
  },
] as const;

type DemoProfile = { id: string; full_name: string; email: string; ward_id: string | null };

function assertSafeExecution(): void {
  if (process.env.DEMO_SEED_CONFIRM !== 'true') {
    throw new Error('Refusing to seed: set DEMO_SEED_CONFIRM=true after reviewing the dry run.');
  }
  if (env.NODE_ENV === 'production' && process.env.DEMO_SEED_ALLOW_PRODUCTION !== 'true') {
    throw new Error('Refusing production seed: set DEMO_SEED_ALLOW_PRODUCTION=true explicitly.');
  }
}

async function preflightDemoCitizenAccounts(
  admin: SupabaseClient,
  authClient: SupabaseClient,
  demoPassword: string,
): Promise<Map<string, string>> {
  const demoEmails = new Set(DEMO_CITIZENS.map((citizen) => citizen.email));
  const usersByEmail = new Map<string, { id: string; demoAccount: boolean }>();

  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Could not query auth users: ${error.message}`);

    for (const user of data.users) {
      const email = user.email?.toLowerCase();
      if (email && demoEmails.has(email)) {
        usersByEmail.set(email, {
          id: user.id,
          demoAccount: user.app_metadata?.demo_account === true,
        });
      }
    }

    if (usersByEmail.size === demoEmails.size || data.users.length < 1000) break;
  }

  const { data: profiles, error: profilesError } = await admin
    .from('profiles')
    .select('id, email, role')
    .in('email', [...demoEmails]);
  if (profilesError) throw new Error(`Could not query demo profiles: ${profilesError.message}`);

  const profilesByEmail = new Map(
    (profiles ?? []).map((profile) => [
      profile.email.toLowerCase(),
      profile as { id: string; email: string; role: string },
    ]),
  );
  const existingDemoUserIds = new Map<string, string>();

  for (const citizen of DEMO_CITIZENS) {
    const user = usersByEmail.get(citizen.email);
    const profile = profilesByEmail.get(citizen.email);

    if (!user && !profile) continue;
    if (
      !user ||
      !user.demoAccount ||
      (profile && (profile.id !== user.id || profile.role !== 'citizen'))
    ) {
      throw new Error(
        `An account or profile already exists for ${citizen.email} and was left untouched. Resolve this email collision before seeding.`,
      );
    }

    const { data, error } = await authClient.auth.signInWithPassword({
      email: citizen.email,
      password: demoPassword,
    });
    if (error || data.user?.id !== user.id) {
      throw new Error(
        `Existing demo account ${citizen.email} could not be verified with the configured demo password and was left untouched.`,
      );
    }
    existingDemoUserIds.set(citizen.email, user.id);
  }

  return existingDemoUserIds;
}

function resolveRuntimeDemoPassword(): { password: string; source: 'env' | 'generated' } {
  const configured = process.env.DEMO_CITIZEN_PASSWORD?.trim();
  if (configured) {
    if (configured.length < 8 || !/[A-Z]/.test(configured) || !/[0-9]/.test(configured)) {
      throw new Error(
        'DEMO_CITIZEN_PASSWORD must be at least 8 characters and include an uppercase letter and a number.',
      );
    }
    return { password: configured, source: 'env' };
  }
  if (process.env.DEMO_GENERATE_PASSWORDS === 'true') {
    return {
      password: `Nv${randomBytes(9).toString('base64url')}9A!`,
      source: 'generated',
    };
  }
  throw new Error(
    'Set DEMO_CITIZEN_PASSWORD (recommended for known demo login) or DEMO_GENERATE_PASSWORDS=true at runtime. Never hardcode passwords in source code.',
  );
}

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

async function ensureDemoCitizenUser(
  admin: SupabaseClient,
  citizen: DemoCitizenSpec,
  wardId: string,
  demoPassword: string,
  existingDemoUserId?: string,
): Promise<DemoProfile> {
  let userId = existingDemoUserId;
  if (!userId) {
    const { data: created, error: createAuthErr } = await admin.auth.admin.createUser({
      email: citizen.email,
      password: demoPassword,
      email_confirm: true,
      user_metadata: {
        full_name: citizen.name,
        phone: citizen.phone,
        address: citizen.address,
        demo_account: true,
      },
      app_metadata: { demo_account: true },
    });
    if (createAuthErr || !created.user) {
      throw new Error(
        `Could not create auth user ${citizen.email}: ${createAuthErr?.message ?? 'unknown error'}`,
      );
    }
    userId = created.user.id;
  }

  const { data: profile, error: upsertErr } = await admin
    .from('profiles')
    .upsert(
      {
        id: userId,
        email: citizen.email,
        full_name: citizen.name,
        phone: citizen.phone,
        address: citizen.address,
        ward_id: wardId,
        role: 'citizen',
        is_active: true,
      },
      { onConflict: 'id' },
    )
    .select('id, full_name, email, ward_id')
    .single<DemoProfile>();

  if (upsertErr || !profile) {
    throw new Error(
      `Could not upsert profile ${citizen.email}: ${upsertErr?.message ?? 'unknown error'}`,
    );
  }
  return profile;
}

async function verifyDemoCitizenLogin(
  authClient: SupabaseClient,
  citizen: DemoCitizenSpec,
  expectedUserId: string,
  demoPassword: string,
): Promise<void> {
  const { data, error } = await authClient.auth.signInWithPassword({
    email: citizen.email,
    password: demoPassword,
  });
  if (error || data.user?.id !== expectedUserId) {
    throw new Error(`Could not verify demo login for ${citizen.email}.`);
  }
}

async function findActiveAdminId(admin: SupabaseClient): Promise<string | null> {
  const { data } = await admin
    .from('profiles')
    .select('id')
    .in('role', ['admin', 'super_admin'])
    .eq('is_active', true)
    .limit(1);
  return (data?.[0]?.id as string | undefined) ?? null;
}

async function loadWardMap(admin: SupabaseClient): Promise<Map<string, string>> {
  const neededCodes = [...new Set(DEMO_PROPERTIES.map((p) => p.wardCode))];
  const { data, error } = await admin
    .from('wards')
    .select('id, code')
    .in('code', neededCodes);
  if (error) throw new Error(`Could not read wards: ${error.message}`);

  const map = new Map((data ?? []).map((w) => [String(w.code), String(w.id)]));
  for (const code of neededCodes) {
    if (!map.has(code)) {
      throw new Error(`Required ward ${code} does not exist in Supabase; aborting.`);
    }
  }
  return map;
}

async function ensureDemoTaxRules(
  admin: SupabaseClient,
  adminId: string | null,
): Promise<Map<string, TaxRuleRecord>> {
  const ruleMap = new Map<string, TaxRuleRecord>();

  for (const spec of DEMO_RULES) {
    const { data: existing, error: fetchErr } = await admin
      .from('tax_rules')
      .select('*')
      .eq('rule_name', spec.ruleName)
      .eq('property_type', spec.propertyType)
      .eq('usage_category', spec.usageCategory)
      .eq('is_active', true)
      .maybeSingle<TaxRuleRecord>();

    if (fetchErr) throw new Error(`Could not query tax_rules: ${fetchErr.message}`);
    if (existing) {
      ruleMap.set(`${spec.propertyType}:${spec.usageCategory}`, existing);
      continue;
    }

    const { data: created, error: insertErr } = await admin
      .from('tax_rules')
      .insert({
        rule_name: spec.ruleName,
        version: 1,
        ward_id: null,
        property_type: spec.propertyType,
        usage_category: spec.usageCategory,
        calculation_method: spec.calculationMethod,
        base_rate_per_sqft: spec.baseRatePerSqft,
        land_rate_per_sqft: spec.landRatePerSqft,
        fixed_charge: spec.fixedCharge,
        rebate_percent: spec.rebatePercent,
        penalty_percent: spec.penaltyPercent,
        effective_from: '2026-04-01',
        effective_to: null,
        due_date_days: spec.dueDateDays,
        is_active: true,
        created_by: adminId,
      })
      .select('*')
      .single<TaxRuleRecord>();

    if (insertErr || !created) {
      throw new Error(
        `Could not insert tax rule "${spec.ruleName}": ${insertErr?.message ?? 'unknown error'}`,
      );
    }
    ruleMap.set(`${spec.propertyType}:${spec.usageCategory}`, created);
  }

  return ruleMap;
}

async function createNotificationOnce(
  admin: SupabaseClient,
  input: {
    userId: string;
    type: string;
    category: NotificationCategory;
    title: string;
    message: string;
    entityType: string;
    entityId: string;
    dedupeKey: string;
  },
): Promise<boolean> {
  const { data: existing } = await admin
    .from('notifications')
    .select('id')
    .eq('dedupe_key', input.dedupeKey)
    .maybeSingle();
  if (existing) return false;

  await notificationRepository.create(admin, {
    user_id: input.userId,
    type: input.type,
    category: input.category,
    title: input.title,
    message: input.message,
    entity_type: input.entityType,
    entity_id: input.entityId,
    dedupe_key: input.dedupeKey,
  });
  return true;
}

async function recordAuditLogOnce(
  admin: SupabaseClient,
  input: {
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string;
    details: Record<string, unknown>;
    createdAtIso: string;
  },
): Promise<boolean> {
  if (!input.actorId) return false;
  const { data: existing } = await admin
    .from('admin_activity_logs')
    .select('id')
    .eq('action', input.action)
    .eq('entity_type', input.entityType)
    .eq('entity_id', input.entityId)
    .maybeSingle();
  if (existing) return false;

  const { error } = await admin.from('admin_activity_logs').insert({
    actor_id: input.actorId,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId,
    details: { ...input.details, demoData: true },
    ip_address: '127.0.0.1',
    created_at: input.createdAtIso,
  });
  if (error) {
    throw new Error(`Could not insert admin activity log ${input.action}: ${error.message}`);
  }
  return true;
}

async function seed(): Promise<void> {
  assertSafeExecution();
  const { password: demoPassword, source: passwordSource } = resolveRuntimeDemoPassword();

  const admin = getSupabaseAdminClient();
  const authClient = getSupabaseAnonClient();
  const existingDemoUserIds = await preflightDemoCitizenAccounts(admin, authClient, demoPassword);
  const wardMap = await loadWardMap(admin);
  const adminId = await findActiveAdminId(admin);
  await ensureDemoTaxRules(admin, adminId);

  const profileMap = new Map<DemoCitizenSpec['key'], DemoProfile>();
  for (const citizen of DEMO_CITIZENS) {
    const profile = await ensureDemoCitizenUser(
      admin,
      citizen,
      wardMap.get(citizen.wardCode)!,
      demoPassword,
      existingDemoUserIds.get(citizen.email),
    );
    profileMap.set(citizen.key, profile);
    await verifyDemoCitizenLogin(authClient, citizen, profile.id, demoPassword);
  }

  let propertiesCreated = 0;
  let assessmentsCreated = 0;
  let paymentsCreated = 0;
  let receiptsCreated = 0;
  let notificationsCreated = 0;
  let auditLogsCreated = 0;

  for (const spec of DEMO_PROPERTIES) {
    const owner = profileMap.get(spec.citizenKey)!;
    const wardId = wardMap.get(spec.wardCode)!;

    // 1. Property (idempotent by property_number)
    let property = (
      await admin
        .from('properties')
        .select('*')
        .eq('property_number', spec.propertyNumber)
        .maybeSingle<PropertyRecord>()
    ).data;

    if (!property) {
      const { data: insertedProp, error: propErr } = await admin
        .from('properties')
        .insert({
          property_number: spec.propertyNumber,
          property_name: spec.propertyName,
          owner_id: owner.id,
          ward_id: wardId,
          address_line: spec.addressLine,
          city: spec.city,
          postal_code: spec.postalCode,
          property_type: spec.propertyType,
          usage_category: spec.usageCategory,
          built_up_area_sqft: spec.builtUpAreaSqft,
          land_area_sqft: spec.landAreaSqft,
          floors: spec.floors,
          construction_year: spec.constructionYear,
          verification_status: 'approved',
          verified_by: adminId,
          verified_at: spec.verifiedAtIso,
          is_archived: false,
          created_at: spec.createdAtIso,
        })
        .select('*')
        .single<PropertyRecord>();
      if (propErr || !insertedProp) {
        throw new Error(
          `Could not insert property ${spec.propertyNumber}: ${propErr?.message ?? 'unknown'}`,
        );
      }
      property = insertedProp;
      propertiesCreated += 1;
    } else if (property.owner_id !== owner.id) {
      // Demo accounts are stable by email, but older seed runs may have left
      // the row attached to a previous profile id. Reconcile ownership so the
      // citizen API and its authorization checks agree.
      const { data: repairedProperty, error: repairError } = await admin
        .from('properties')
        .update({ owner_id: owner.id })
        .eq('id', property.id)
        .select('*')
        .single<PropertyRecord>();
      if (repairError || !repairedProperty) {
        throw new Error(
          `Could not repair property owner ${spec.propertyNumber}: ${repairError?.message ?? 'unknown error'}`,
        );
      }
      property = repairedProperty;
    }

    if (
      await createNotificationOnce(admin, {
        userId: owner.id,
        type: 'property_registered',
        category: 'property',
        title: 'Property Successfully Registered',
        message: `${spec.propertyName} (${spec.propertyNumber}) in ${spec.city} was registered under ${spec.wardCode}.`,
        entityType: 'property',
        entityId: property.id,
        dedupeKey: `${DEMO_PREFIX}:notif:prop_reg:${spec.propertyNumber}`,
      })
    ) {
      notificationsCreated += 1;
    }

    if (
      await createNotificationOnce(admin, {
        userId: owner.id,
        type: 'property_approved',
        category: 'property',
        title: 'Property Verification Approved',
        message: `Municipal verification for ${spec.propertyNumber} is complete and approved for FY ${FINANCIAL_YEAR}.`,
        entityType: 'property',
        entityId: property.id,
        dedupeKey: `${DEMO_PREFIX}:notif:prop_appr:${spec.propertyNumber}`,
      })
    ) {
      notificationsCreated += 1;
    }

    if (
      await recordAuditLogOnce(admin, {
        actorId: adminId,
        action: 'property.approve',
        entityType: 'property',
        entityId: property.id,
        details: { propertyNumber: spec.propertyNumber, wardCode: spec.wardCode },
        createdAtIso: spec.verifiedAtIso,
      })
    ) {
      auditLogsCreated += 1;
    }

    // 2. Tax Assessment + Line Items (calculated via existing tax engine)
    const rule = await taxRepository.findEffectiveRule(admin, {
      wardId,
      propertyType: spec.propertyType,
      usageCategory: spec.usageCategory,
      onDate: spec.assessCreatedAtIso.slice(0, 10),
    });
    if (!rule) {
      throw new Error(
        `No effective tax rule found for ${spec.propertyType}:${spec.usageCategory}; aborting.`,
      );
    }

    let assessment = (
      await admin
        .from('tax_assessments')
        .select('*')
        .eq('property_id', property.id)
        .eq('financial_year', FINANCIAL_YEAR)
        .neq('status', 'cancelled')
        .maybeSingle<{
          id: string;
          assessment_number: string;
          property_id: string;
          owner_id: string;
          financial_year: string;
          total_payable: number;
          amount_paid: number;
          outstanding_amount: number;
          due_date: string;
          status: string;
        }>()
    ).data;

    const suffix = spec.propertyNumber.slice(-5);
    const assessmentNumber = `${DEMO_PREFIX}-ASSESS-${suffix}`;

    if (!assessment) {
      const calc = calculateAssessmentAmounts(property, rule, {
        applyRebate: spec.applyRebate,
        applyPenalty: spec.applyPenalty,
      });

      const initialStatus = spec.paymentPlan.kind === 'overdue' ? 'overdue' : 'unpaid';

      const createdBundle = await taxRepository.createAssessmentWithItems(
        admin,
        {
          assessment_number: assessmentNumber,
          property_id: property.id,
          owner_id: owner.id,
          tax_rule_id: rule.id,
          rule_version: rule.version,
          financial_year: FINANCIAL_YEAR,
          calculation_inputs: calc.calculationInputs,
          rule_snapshot: rule as unknown as Record<string, unknown>,
          taxable_value: calc.taxableValue,
          base_tax: calc.baseTax,
          rebate_amount: calc.rebateAmount,
          penalty_amount: calc.penaltyAmount,
          total_payable: calc.totalPayable,
          amount_paid: 0,
          outstanding_amount: calc.totalPayable,
          due_date: spec.dueDate,
          status: initialStatus,
          issued_by: adminId,
        },
        calc.items,
      );

      await admin
        .from('tax_assessments')
        .update({ created_at: spec.assessCreatedAtIso })
        .eq('id', createdBundle.assessment.id);

      assessment = createdBundle.assessment;
      assessmentsCreated += 1;
    } else if (assessment.owner_id !== owner.id) {
      const { data: repairedAssessment, error: repairError } = await admin
        .from('tax_assessments')
        .update({ owner_id: owner.id })
        .eq('id', assessment.id)
        .select('*')
        .single<typeof assessment>();
      if (repairError || !repairedAssessment) {
        throw new Error(
          `Could not repair assessment owner ${assessment.assessment_number}: ${repairError?.message ?? 'unknown error'}`,
        );
      }
      assessment = repairedAssessment;
    }

    if (
      await createNotificationOnce(admin, {
        userId: owner.id,
        type: 'assessment_issued',
        category: 'assessment',
        title: 'New Tax Assessment Available',
        message: `Assessment ${assessment.assessment_number} for FY ${FINANCIAL_YEAR} (Total: INR ${Number(assessment.total_payable).toFixed(2)}, Due: ${assessment.due_date}) is ready.`,
        entityType: 'tax_assessment',
        entityId: assessment.id,
        dedupeKey: `${DEMO_PREFIX}:notif:assess:${spec.propertyNumber}`,
      })
    ) {
      notificationsCreated += 1;
    }

    if (
      await recordAuditLogOnce(admin, {
        actorId: adminId,
        action: 'assessment.generate',
        entityType: 'tax_assessment',
        entityId: assessment.id,
        details: {
          assessmentNumber: assessment.assessment_number,
          propertyNumber: spec.propertyNumber,
          totalPayable: Number(assessment.total_payable),
        },
        createdAtIso: spec.assessCreatedAtIso,
      })
    ) {
      auditLogsCreated += 1;
    }

    // 3. Simulated Payment & Receipt (only for verified full/partial payments)
    const plan = spec.paymentPlan;
    if (plan.kind === 'overdue') {
      if (
        await createNotificationOnce(admin, {
          userId: owner.id,
          type: 'payment_reminder',
          category: 'reminder',
          title: 'Overdue Tax Payment Reminder',
          message: `Assessment ${assessment.assessment_number} (${spec.propertyNumber}) is overdue since ${plan.dueDate}. Outstanding balance: INR ${Number(assessment.outstanding_amount).toFixed(2)}.`,
          entityType: 'tax_assessment',
          entityId: assessment.id,
          dedupeKey: `${DEMO_PREFIX}:notif:overdue:${spec.propertyNumber}`,
        })
      ) {
        notificationsCreated += 1;
      }
      if (
        await recordAuditLogOnce(admin, {
          actorId: adminId,
          action: 'defaulter.remind',
          entityType: 'tax_assessment',
          entityId: assessment.id,
          details: {
            assessmentNumber: assessment.assessment_number,
            propertyNumber: spec.propertyNumber,
            outstanding: Number(assessment.outstanding_amount),
          },
          createdAtIso: '2026-10-15T10:00:00.000Z',
        })
      ) {
        auditLogsCreated += 1;
      }
      continue;
    }

    const paymentKey = `${DEMO_PREFIX}-PAY-${suffix}`;
    const existingPayment = (
      await admin
        .from('payments')
        .select('id, status')
        .eq('idempotency_key', paymentKey)
        .maybeSingle<{ id: string; status: string }>()
    ).data;

    let paymentId = existingPayment?.id;
    const totalPayable = Number(assessment.total_payable);
    const paymentAmount =
      plan.kind === 'partial' ? money(totalPayable * plan.fraction) : totalPayable;

    if (!existingPayment) {
      const initialPaymentStatus = plan.kind === 'pending' ? 'pending' : 'created';
      const createdAtTs = plan.kind === 'pending' ? plan.createdAtIso : plan.paidAtIso;

      const { data: insertedPay, error: payErr } = await admin
        .from('payments')
        .insert({
          assessment_id: assessment.id,
          citizen_id: owner.id,
          idempotency_key: paymentKey,
          provider: 'simulated',
          is_simulated: true,
          gateway_mode: 'simulated',
          gateway_order_id: `SIM_ORD_${suffix}`,
          amount: Math.max(1, paymentAmount),
          currency: 'INR',
          status: initialPaymentStatus,
          payment_method: plan.paymentMethod,
          created_at: createdAtTs,
        })
        .select('id')
        .single<{ id: string }>();

      if (payErr || !insertedPay) {
        throw new Error(
          `Could not create payment ${paymentKey}: ${payErr?.message ?? 'unknown error'}`,
        );
      }
      paymentId = insertedPay.id;
      paymentsCreated += 1;
    }

    if (plan.kind === 'pending') {
      if (
        await createNotificationOnce(admin, {
          userId: owner.id,
          type: 'tax_due_soon',
          category: 'reminder',
          title: 'Tax Due Date Approaching',
          message: `Pending payment of INR ${totalPayable.toFixed(2)} for ${spec.propertyNumber} (${assessment.assessment_number}) is due by ${assessment.due_date}.`,
          entityType: 'tax_assessment',
          entityId: assessment.id,
          dedupeKey: `${DEMO_PREFIX}:notif:due_soon:${spec.propertyNumber}`,
        })
      ) {
        notificationsCreated += 1;
      }
      continue;
    }

    // Complete verified payment & issue simulated receipt via atomic RPC
    const existingReceipt = (
      await admin
        .from('receipts')
        .select('id')
        .eq('payment_id', paymentId!)
        .maybeSingle<{ id: string }>()
    ).data;

    let receiptId = existingReceipt?.id;
    const receiptNumber = `${DEMO_PREFIX}-RCPT-${suffix}`;

    if (!receiptId) {
      const receiptSnapshot = {
        demoData: true,
        isSimulated: true,
        citizenName: owner.full_name,
        citizenEmail: owner.email,
        propertyNumber: spec.propertyNumber,
        propertyAddress: `${spec.addressLine}, ${spec.city} ${spec.postalCode}`,
        assessmentNumber: assessment.assessment_number,
        financialYear: FINANCIAL_YEAR,
        remainingBalance: money(totalPayable - paymentAmount),
        paymentMethod: plan.paymentMethod,
      };

      const { data: rpcData, error: rpcError } = await admin.rpc('finalize_verified_payment', {
        p_payment_id: paymentId,
        p_gateway_payment_id: `SIM_PAY_${suffix}`,
        p_gateway_signature: `SIMULATED_DEMO_SIG_${suffix}`,
        p_payment_method: plan.paymentMethod,
        p_receipt_number: receiptNumber,
        p_receipt_snapshot: receiptSnapshot,
      });

      if (rpcError) {
        throw new Error(`Could not finalize demo payment ${paymentKey}: ${rpcError.message}`);
      }

      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      receiptId = row?.receipt_id as string | undefined;

      // Stamp historical FY 2026-27 timeline dates so monthly collections charts reflect multi-month activity
      await Promise.all([
        admin
          .from('payments')
          .update({ verified_at: plan.paidAtIso, created_at: plan.paidAtIso })
          .eq('id', paymentId),
        receiptId
          ? admin
              .from('receipts')
              .update({ payment_date: plan.paidAtIso, created_at: plan.paidAtIso })
              .eq('id', receiptId)
          : Promise.resolve(),
      ]);

      receiptsCreated += 1;
    }

    if (
      await createNotificationOnce(admin, {
        userId: owner.id,
        type: 'payment_verified',
        category: 'payment',
        title: 'Simulated Payment Recorded',
        message: `Simulated payment of INR ${paymentAmount.toFixed(2)} for ${assessment.assessment_number} (${spec.propertyNumber}) was recorded.`,
        entityType: 'payment',
        entityId: paymentId!,
        dedupeKey: `${DEMO_PREFIX}:notif:pay_ver:${spec.propertyNumber}`,
      })
    ) {
      notificationsCreated += 1;
    }

    if (
      receiptId &&
      (await createNotificationOnce(admin, {
        userId: owner.id,
        type: 'receipt_generated',
        category: 'payment',
        title: 'Digital Receipt Generated',
        message: `Simulated demonstration receipt ${receiptNumber} for INR ${paymentAmount.toFixed(2)} is ready to download.`,
        entityType: 'receipt',
        entityId: receiptId,
        dedupeKey: `${DEMO_PREFIX}:notif:rcpt:${spec.propertyNumber}`,
      }))
    ) {
      notificationsCreated += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        demoCitizensCount: DEMO_CITIZENS.length,
        verifiedDemoLogins: DEMO_CITIZENS.length,
        passwordSource,
        createdInThisRun: {
          properties: propertiesCreated,
          assessments: assessmentsCreated,
          payments: paymentsCreated,
          receipts: receiptsCreated,
          notifications: notificationsCreated,
          adminActivityLogs: auditLogsCreated,
        },
        credentialNote:
          'Demo account passwords were read at runtime and are not stored in source code or frontend bundles.',
      },
      null,
      2,
    ),
  );
}

void seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
