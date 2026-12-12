import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { env } from '../config/env.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { taxRepository } from '../repositories/tax.repository.js';
import type { PropertyType, TaxRuleRecord, UsageCategory } from '../types/domain.js';
import { calculateAssessmentAmounts } from '../services/tax.service.js';

const FINANCIAL_YEAR = '2026-2027';
const DEMO_PREFIX = 'NIVARA-DEMO-2026';

const citizens = [
  {
    key: 'rahul',
    name: 'Rahul Kumar',
    email: 'demo.rahul.kumar@nivara-demo.example',
    password: 'NivaraDemo#01!',
  },
  {
    key: 'ananya',
    name: 'Ananya Sharma',
    email: 'demo.ananya.sharma@nivara-demo.example',
    password: 'NivaraDemo#02!',
  },
  {
    key: 'arjun',
    name: 'Arjun Gowda',
    email: 'demo.arjun.gowda@nivara-demo.example',
    password: 'NivaraDemo#03!',
  },
  {
    key: 'priya',
    name: 'Priya Shetty',
    email: 'demo.priya.shetty@nivara-demo.example',
    password: 'NivaraDemo#04!',
  },
  {
    key: 'kiran',
    name: 'Kiran Kumar',
    email: 'demo.kiran.kumar@nivara-demo.example',
    password: 'NivaraDemo#05!',
  },
] as const;

const properties = [
  [
    'rahul',
    'DEMO-2026-RK-01',
    '12 Saraswathipuram 3rd Main',
    'Mysuru',
    '570009',
    'WARD-01',
    'residential',
    'self_occupied',
    1200,
    1500,
    2,
    2016,
  ],
  [
    'rahul',
    'DEMO-2026-RK-02',
    '44 Hebbal Industrial Area',
    'Mysuru',
    '570016',
    'WARD-02',
    'commercial',
    'rented',
    2400,
    3000,
    2,
    2012,
  ],
  [
    'ananya',
    'DEMO-2026-AS-01',
    '8 Kuvempu Nagar 2nd Stage',
    'Mysuru',
    '570023',
    'WARD-03',
    'residential',
    'self_occupied',
    980,
    1300,
    1,
    2019,
  ],
  [
    'ananya',
    'DEMO-2026-AS-02',
    '21 Ring Road Service Lane',
    'Mandya',
    '571401',
    'WARD-04',
    'commercial',
    'commercial',
    1800,
    2200,
    2,
    2015,
  ],
  [
    'arjun',
    'DEMO-2026-AG-01',
    '5 Vidyaranyapuram Extension',
    'Mysuru',
    '570008',
    'WARD-01',
    'residential',
    'rented',
    1450,
    1800,
    2,
    2014,
  ],
  [
    'arjun',
    'DEMO-2026-AG-02',
    '17 Hootagalli Industrial Layout',
    'Mysuru',
    '570018',
    'WARD-02',
    'commercial',
    'commercial',
    3200,
    4200,
    3,
    2010,
  ],
  [
    'priya',
    'DEMO-2026-PS-01',
    '31 Gokulam 3rd Stage',
    'Mysuru',
    '570002',
    'WARD-03',
    'residential',
    'self_occupied',
    1100,
    1400,
    2,
    2020,
  ],
  [
    'priya',
    'DEMO-2026-PS-02',
    '6 Bannur Road Market Street',
    'Tirumakudalu Narasipura',
    '571124',
    'WARD-04',
    'commercial',
    'rented',
    1600,
    2000,
    1,
    2017,
  ],
  [
    'kiran',
    'DEMO-2026-KK-01',
    '19 Kuvempu Nagar Main Road',
    'Mysuru',
    '570023',
    'WARD-03',
    'residential',
    'self_occupied',
    1250,
    1600,
    2,
    2018,
  ],
  [
    'kiran',
    'DEMO-2026-KK-02',
    '3 Hunsur Road Commercial Complex',
    'Mysuru',
    '570012',
    'WARD-02',
    'commercial',
    'commercial',
    2100,
    2600,
    2,
    2013,
  ],
] as const;

const paymentPlan = [
  ['DEMO-2026-RK-01', 'full'],
  ['DEMO-2026-RK-02', 'partial'],
  ['DEMO-2026-AS-01', 'unpaid'],
  ['DEMO-2026-AS-02', 'pending'],
  ['DEMO-2026-AG-01', 'failed'],
  ['DEMO-2026-AG-02', 'full'],
  ['DEMO-2026-PS-01', 'partial'],
  ['DEMO-2026-PS-02', 'overdue'],
  ['DEMO-2026-KK-01', 'unpaid'],
  ['DEMO-2026-KK-02', 'full'],
] as const;

type DemoProfile = { id: string; full_name: string; email: string };
type DemoProperty = {
  id: string;
  property_number: string;
  owner_id: string;
  ward_id: string;
  property_type: PropertyType;
  usage_category: UsageCategory;
  built_up_area_sqft: number;
  land_area_sqft: number;
  floors: number;
  construction_year: number;
};

function assertSafeExecution(): void {
  if (process.env.DEMO_SEED_CONFIRM !== 'true') {
    throw new Error('Refusing to seed: set DEMO_SEED_CONFIRM=true after reviewing the dry run.');
  }
  if (env.NODE_ENV === 'production' && process.env.DEMO_SEED_ALLOW_PRODUCTION !== 'true') {
    throw new Error('Refusing production seed: set DEMO_SEED_ALLOW_PRODUCTION=true explicitly.');
  }
}

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

async function findOrCreateAuthUser(
  admin: ReturnType<typeof getSupabaseAdminClient>,
  citizen: (typeof citizens)[number],
): Promise<DemoProfile> {
  const { data: existing } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const found = existing.users.find((user) => user.email?.toLowerCase() === citizen.email);
  const user = found
    ? (
        await admin.auth.admin.updateUserById(found.id, {
          password: citizen.password,
          email_confirm: true,
          user_metadata: { full_name: citizen.name, demo_account: true },
        })
      ).data.user
    : (
        await admin.auth.admin.createUser({
          email: citizen.email,
          password: citizen.password,
          email_confirm: true,
          user_metadata: { full_name: citizen.name, demo_account: true },
        })
      ).data.user;

  if (!user) throw new Error(`Could not create or load ${citizen.email}`);

  const { data: profile, error } = await admin
    .from('profiles')
    .upsert(
      {
        id: user.id,
        email: citizen.email,
        full_name: citizen.name,
        phone: '+91 90000 00000',
        address: 'NIVARA demonstration account',
        role: 'citizen',
        is_active: true,
      },
      { onConflict: 'id' },
    )
    .select('id, full_name, email')
    .single<DemoProfile>();
  if (error || !profile)
    throw new Error(
      `Could not upsert profile ${citizen.email}: ${error?.message ?? 'unknown error'}`,
    );
  return profile;
}

async function findAdminId(admin: SupabaseClient): Promise<string | null> {
  const { data } = await admin
    .from('profiles')
    .select('id')
    .in('role', ['admin', 'super_admin'])
    .eq('is_active', true)
    .limit(1);
  return data?.[0]?.id ?? null;
}

async function getWards(admin: SupabaseClient): Promise<Map<string, string>> {
  const { data, error } = await admin
    .from('wards')
    .select('id, code')
    .in('code', [...new Set(properties.map((row) => row[5]))]);
  if (error) throw new Error(`Could not read wards: ${error.message}`);
  const wards = new Map((data ?? []).map((ward) => [ward.code as string, ward.id as string]));
  for (const code of new Set(properties.map((row) => row[5]))) {
    if (!wards.has(code))
      throw new Error(`Required ward ${code} does not exist; no writes performed.`);
  }
  return wards;
}

async function getRules(
  admin: SupabaseClient,
  wards: Map<string, string>,
): Promise<Map<string, TaxRuleRecord>> {
  const rules = new Map<string, TaxRuleRecord>();
  const today = new Date().toISOString().slice(0, 10);
  for (const row of properties) {
    const key = `${row[6]}:${row[7]}:${row[5]}`;
    if (rules.has(key)) continue;
    const rule = await taxRepository.findEffectiveRule(admin, {
      wardId: wards.get(row[5])!,
      propertyType: row[6] as PropertyType,
      usageCategory: row[7] as UsageCategory,
      onDate: today,
    });
    if (!rule) throw new Error(`No active tax rule for ${key}; no writes performed.`);
    rules.set(key, rule);
  }
  return rules;
}

async function seed(): Promise<void> {
  assertSafeExecution();
  const admin = getSupabaseAdminClient();
  const wards = await getWards(admin);
  const rules = await getRules(admin, wards);
  const adminId = await findAdminId(admin);
  const profiles = new Map<string, DemoProfile>();

  for (const citizen of citizens)
    profiles.set(citizen.key, await findOrCreateAuthUser(admin, citizen));

  const propertyMap = new Map<string, DemoProperty>();
  for (const row of properties) {
    const profile = profiles.get(row[0])!;
    const wardId = wards.get(row[5])!;
    const existing = (
      await admin
        .from('properties')
        .select('*')
        .eq('property_number', row[1])
        .maybeSingle<DemoProperty>()
    ).data;
    if (existing) {
      propertyMap.set(row[1], existing);
      continue;
    }
    const { data, error } = await admin
      .from('properties')
      .insert({
        property_number: row[1],
        owner_id: profile.id,
        ward_id: wardId,
        address_line: row[2],
        city: row[3],
        postal_code: row[4],
        property_type: row[6],
        usage_category: row[7],
        built_up_area_sqft: row[8],
        land_area_sqft: row[9],
        floors: row[10],
        construction_year: row[11],
        verification_status: 'approved',
        verified_by: adminId,
        verified_at: new Date().toISOString(),
        is_archived: false,
      })
      .select('*')
      .single<DemoProperty>();
    if (error || !data)
      throw new Error(`Could not insert ${row[1]}: ${error?.message ?? 'unknown error'}`);
    propertyMap.set(row[1], data);
  }

  const assessmentMap = new Map<
    string,
    {
      id: string;
      total_payable: number;
      outstanding_amount: number;
      property_id: string;
      owner_id: string;
      financial_year: string;
    }
  >();
  for (const [propertyNumber] of paymentPlan) {
    const property = propertyMap.get(propertyNumber)!;
    const existing = (
      await admin
        .from('tax_assessments')
        .select('*')
        .eq('property_id', property.id)
        .eq('financial_year', FINANCIAL_YEAR)
        .neq('status', 'cancelled')
        .maybeSingle()
    ).data;
    if (existing) {
      assessmentMap.set(propertyNumber, existing);
      continue;
    }
    const propertyRow = properties.find((row) => row[1] === propertyNumber)!;
    const rule = rules.get(`${propertyRow[6]}:${propertyRow[7]}:${propertyRow[5]}`)!;
    const calc = calculateAssessmentAmounts(propertyRowToDomain(propertyRow), rule, {
      applyRebate: false,
      applyPenalty: false,
    });
    const data = await taxRepository.createAssessmentWithItems(
      admin,
      {
        assessment_number: `${DEMO_PREFIX}-ASSESS-${propertyNumber.slice(-5)}`,
        property_id: property.id,
        owner_id: property.owner_id,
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
        due_date: new Date(Date.now() + rule.due_date_days * 86_400_000).toISOString().slice(0, 10),
        status: 'unpaid',
        issued_by: adminId,
      },
      calc.items,
    );
    if (!data?.assessment) throw new Error(`Could not create assessment ${propertyNumber}`);
    assessmentMap.set(propertyNumber, data.assessment);
  }

  for (const [propertyNumber, paymentType] of paymentPlan) {
    const assessment = assessmentMap.get(propertyNumber)!;
    const profile = [...profiles.values()].find(
      (candidate) => candidate.id === assessment.owner_id,
    )!;
    const paymentKey = `${DEMO_PREFIX}-PAY-${propertyNumber}`;
    const existing = (
      await admin.from('payments').select('*').eq('idempotency_key', paymentKey).maybeSingle()
    ).data;
    if (existing) continue;
    const amount =
      paymentType === 'partial'
        ? money(Number(assessment.total_payable) * 0.4)
        : Number(assessment.total_payable);
    const status =
      paymentType === 'pending' ? 'pending' : paymentType === 'failed' ? 'failed' : 'created';
    const { data: payment, error } = await admin
      .from('payments')
      .insert({
        assessment_id: assessment.id,
        citizen_id: profile.id,
        idempotency_key: paymentKey,
        provider: 'simulated',
        is_simulated: true,
        gateway_mode: 'simulated',
        gateway_order_id: paymentKey,
        amount: Math.max(1, amount),
        currency: 'INR',
        status,
        payment_method: 'upi_demo',
        failure_reason: paymentType === 'failed' ? 'Demonstration payment declined' : null,
      })
      .select('*')
      .single<{
        id: string;
        assessment_id: string;
        citizen_id: string;
        gateway_order_id: string;
        amount: number;
      }>();
    if (error || !payment)
      throw new Error(
        `Could not create payment ${paymentKey}: ${error?.message ?? 'unknown error'}`,
      );
    if (paymentType === 'full' || paymentType === 'partial') {
      const receiptNumber = `${DEMO_PREFIX}-RCPT-${propertyNumber.slice(-5)}`;
      const receiptSnapshot = {
        demoData: true,
        citizenName: profile.full_name,
        citizenEmail: profile.email,
        propertyNumber,
        assessmentNumber: `${DEMO_PREFIX}-ASSESS-${propertyNumber.slice(-5)}`,
        remainingBalance: money(Number(assessment.total_payable) - amount),
        paymentMethod: 'UPI Demonstration',
      };
      const { error: rpcError } = await admin.rpc('finalize_verified_payment', {
        p_payment_id: payment.id,
        p_gateway_payment_id: `${paymentKey}-VERIFIED`,
        p_gateway_signature: 'DEMO-SIMULATED-SIGNATURE',
        p_payment_method: 'upi_demo',
        p_receipt_number: receiptNumber,
        p_receipt_snapshot: receiptSnapshot,
      });
      if (rpcError)
        throw new Error(`Could not finalize demo payment ${paymentKey}: ${rpcError.message}`);
    }
    await notificationRepository.create(admin, {
      user_id: profile.id,
      type: 'payment_demo',
      category: 'payment',
      title: 'Demo Payment Record',
      message: `A simulated demonstration payment record was created for ${propertyNumber}.`,
      entity_type: 'payment',
      entity_id: payment.id,
      dedupe_key: `${paymentKey}:notification`,
    });
  }

  for (const [propertyNumber, paymentType] of paymentPlan) {
    if (paymentType !== 'overdue') continue;
    const assessment = assessmentMap.get(propertyNumber)!;
    await admin
      .from('tax_assessments')
      .update({ status: 'overdue' })
      .eq('id', assessment.id)
      .eq('amount_paid', 0);
  }
  console.log(
    JSON.stringify(
      {
        demoCitizens: citizens.length,
        properties: properties.length,
        assessments: assessmentMap.size,
        simulatedPayments: paymentPlan.length,
        note: 'Seed completed idempotently; existing matching demo records were preserved.',
      },
      null,
      2,
    ),
  );
}

function propertyRowToDomain(row: (typeof properties)[number]) {
  return {
    built_up_area_sqft: row[8],
    land_area_sqft: row[9],
    property_type: row[6] as PropertyType,
    usage_category: row[7] as UsageCategory,
    ward_id: row[5],
    floors: row[10],
  };
}

void seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
