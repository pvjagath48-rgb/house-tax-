import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { propertyRepository } from '../repositories/property.repository.js';
import { taxRepository } from '../repositories/tax.repository.js';
import { invalidateAnalyticsCache } from './analytics.service.js';
import { communicationService } from './communication.service.js';
import type {
  AuthenticatedUser,
  CalculationMethod,
  PropertyRecord,
  PropertyType,
  TaxRuleRecord,
  UsageCategory,
} from '../types/domain.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { addMoney, mulMoney, percentOf, roundMoney, subMoney, toDecimal } from '../utils/money.js';

export interface TaxCalculationOutput {
  taxableValue: number;
  baseTax: number;
  rebateAmount: number;
  penaltyAmount: number;
  totalPayable: number;
  items: Array<{
    item_code: string;
    label: string;
    amount: number;
    item_type: 'charge' | 'rebate' | 'penalty';
    metadata: Record<string, unknown>;
  }>;
  calculationInputs: Record<string, unknown>;
}

export function calculateAssessmentAmounts(
  property: Pick<
    PropertyRecord,
    | 'built_up_area_sqft'
    | 'land_area_sqft'
    | 'property_type'
    | 'usage_category'
    | 'ward_id'
    | 'floors'
  >,
  rule: TaxRuleRecord,
  options: { applyRebate: boolean; applyPenalty: boolean },
): TaxCalculationOutput {
  const builtUp = toDecimal(property.built_up_area_sqft);
  const land = toDecimal(property.land_area_sqft);

  if (builtUp.isNegative() || land.isNegative()) {
    throw new ValidationError('Property area inputs cannot be negative');
  }

  let baseTax = toDecimal(0);
  const items: TaxCalculationOutput['items'] = [];

  if (rule.calculation_method === 'area_rate') {
    if (builtUp.isZero() && land.isZero()) {
      throw new ValidationError(
        'Built-up area or land area must be greater than zero for area_rate rules',
      );
    }
    const builtUpCharge = mulMoney(builtUp, rule.base_rate_per_sqft);
    const landCharge = mulMoney(land, rule.land_rate_per_sqft);
    baseTax = addMoney(builtUpCharge, landCharge);

    items.push({
      item_code: 'BUILT_UP_TAX',
      label: `Built-up area (${builtUp.toFixed(2)} sq.ft × ${rule.base_rate_per_sqft})`,
      amount: roundMoney(builtUpCharge),
      item_type: 'charge',
      metadata: { area: builtUp.toNumber(), rate: rule.base_rate_per_sqft },
    });
    if (landCharge.gt(0)) {
      items.push({
        item_code: 'LAND_TAX',
        label: `Land area (${land.toFixed(2)} sq.ft × ${rule.land_rate_per_sqft})`,
        amount: roundMoney(landCharge),
        item_type: 'charge',
        metadata: { area: land.toNumber(), rate: rule.land_rate_per_sqft },
      });
    }
  } else if (rule.calculation_method === 'fixed_flat') {
    baseTax = toDecimal(rule.fixed_charge).toDecimalPlaces(2);
    items.push({
      item_code: 'FIXED_ASSESSMENT',
      label: `Configured flat charge (${rule.rule_name})`,
      amount: roundMoney(baseTax),
      item_type: 'charge',
      metadata: { fixedCharge: rule.fixed_charge },
    });
  } else if (rule.calculation_method === 'hybrid') {
    const fixedPart = toDecimal(rule.fixed_charge).toDecimalPlaces(2);
    const builtUpCharge = mulMoney(builtUp, rule.base_rate_per_sqft);
    const landCharge = mulMoney(land, rule.land_rate_per_sqft);
    baseTax = addMoney(addMoney(fixedPart, builtUpCharge), landCharge);

    items.push(
      {
        item_code: 'FIXED_BASE',
        label: `Fixed base component (${rule.rule_name})`,
        amount: roundMoney(fixedPart),
        item_type: 'charge',
        metadata: { fixedCharge: rule.fixed_charge },
      },
      {
        item_code: 'BUILT_UP_TAX',
        label: `Built-up area (${builtUp.toFixed(2)} sq.ft × ${rule.base_rate_per_sqft})`,
        amount: roundMoney(builtUpCharge),
        item_type: 'charge',
        metadata: { area: builtUp.toNumber(), rate: rule.base_rate_per_sqft },
      },
    );
    if (landCharge.gt(0)) {
      items.push({
        item_code: 'LAND_TAX',
        label: `Land area (${land.toFixed(2)} sq.ft × ${rule.land_rate_per_sqft})`,
        amount: roundMoney(landCharge),
        item_type: 'charge',
        metadata: { area: land.toNumber(), rate: rule.land_rate_per_sqft },
      });
    }
  } else {
    throw new ValidationError(
      `Unsupported or unconfigured tax calculation method: ${String(rule.calculation_method)}`,
    );
  }

  const rebateAmount = options.applyRebate ? percentOf(baseTax, rule.rebate_percent) : toDecimal(0);
  const penaltyAmount = options.applyPenalty
    ? percentOf(baseTax, rule.penalty_percent)
    : toDecimal(0);

  if (rebateAmount.gt(0)) {
    items.push({
      item_code: 'CONFIGURED_REBATE',
      label: `Configured rebate (${rule.rebate_percent}%)`,
      amount: roundMoney(rebateAmount),
      item_type: 'rebate',
      metadata: { rebatePercent: rule.rebate_percent },
    });
  }
  if (penaltyAmount.gt(0)) {
    items.push({
      item_code: 'CONFIGURED_PENALTY',
      label: `Configured late penalty (${rule.penalty_percent}%)`,
      amount: roundMoney(penaltyAmount),
      item_type: 'penalty',
      metadata: { penaltyPercent: rule.penalty_percent },
    });
  }

  const totalPayable = addMoney(subMoney(baseTax, rebateAmount), penaltyAmount);

  return {
    taxableValue: roundMoney(baseTax),
    baseTax: roundMoney(baseTax),
    rebateAmount: roundMoney(rebateAmount),
    penaltyAmount: roundMoney(penaltyAmount),
    totalPayable: roundMoney(totalPayable),
    items,
    calculationInputs: {
      builtUpAreaSqft: builtUp.toNumber(),
      landAreaSqft: land.toNumber(),
      floors: property.floors,
      propertyType: property.property_type,
      usageCategory: property.usage_category,
      wardId: property.ward_id,
      applyRebate: options.applyRebate,
      applyPenalty: options.applyPenalty,
    },
  };
}

export const taxService = {
  async listPublicActiveRules(_client: SupabaseClient) {
    return taxRepository.listActiveRules(getSupabaseAdminClient());
  },

  async adminListRules() {
    const adminClient = getSupabaseAdminClient();
    return taxRepository.listAllRules(adminClient);
  },

  async adminCreateRule(
    actor: AuthenticatedUser,
    input: {
      ruleName: string;
      wardId?: string | null;
      propertyType: PropertyType;
      usageCategory: UsageCategory;
      calculationMethod: CalculationMethod;
      baseRatePerSqft: number;
      landRatePerSqft: number;
      fixedCharge: number;
      rebatePercent: number;
      penaltyPercent: number;
      effectiveFrom: string;
      effectiveTo?: string | null;
      dueDateDays: number;
    },
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    const created = await taxRepository.createRule(adminClient, {
      rule_name: input.ruleName,
      version: 1,
      ward_id: input.wardId ?? null,
      property_type: input.propertyType,
      usage_category: input.usageCategory,
      calculation_method: input.calculationMethod,
      base_rate_per_sqft: input.baseRatePerSqft,
      land_rate_per_sqft: input.landRatePerSqft,
      fixed_charge: input.fixedCharge,
      rebate_percent: input.rebatePercent,
      penalty_percent: input.penaltyPercent,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo ?? null,
      due_date_days: input.dueDateDays,
      is_active: true,
      created_by: actor.id,
    });

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'tax_rule.create',
      entityType: 'tax_rule',
      entityId: created.id,
      details: { ruleName: created.rule_name, version: created.version },
      ipAddress,
    });

    return created;
  },

  async adminUpdateRule(
    actor: AuthenticatedUser,
    ruleId: string,
    input: Record<string, unknown>,
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    const existing = await taxRepository.findRuleById(adminClient, ruleId);
    if (!existing) throw new NotFoundError('Tax rule not found');

    const patch: Partial<TaxRuleRecord> = { version: existing.version + 1 };
    if (input.ruleName !== undefined) patch.rule_name = String(input.ruleName);
    if (input.wardId !== undefined) patch.ward_id = (input.wardId as string | null) ?? null;
    if (input.propertyType !== undefined) patch.property_type = input.propertyType as PropertyType;
    if (input.usageCategory !== undefined)
      patch.usage_category = input.usageCategory as UsageCategory;
    if (input.calculationMethod !== undefined)
      patch.calculation_method = input.calculationMethod as CalculationMethod;
    if (input.baseRatePerSqft !== undefined)
      patch.base_rate_per_sqft = Number(input.baseRatePerSqft);
    if (input.landRatePerSqft !== undefined)
      patch.land_rate_per_sqft = Number(input.landRatePerSqft);
    if (input.fixedCharge !== undefined) patch.fixed_charge = Number(input.fixedCharge);
    if (input.rebatePercent !== undefined) patch.rebate_percent = Number(input.rebatePercent);
    if (input.penaltyPercent !== undefined) patch.penalty_percent = Number(input.penaltyPercent);
    if (input.effectiveFrom !== undefined) patch.effective_from = String(input.effectiveFrom);
    if (input.effectiveTo !== undefined)
      patch.effective_to = (input.effectiveTo as string | null) ?? null;
    if (input.dueDateDays !== undefined) patch.due_date_days = Number(input.dueDateDays);

    const updated = await taxRepository.updateRule(adminClient, ruleId, patch);

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'tax_rule.update',
      entityType: 'tax_rule',
      entityId: ruleId,
      details: { previousVersion: existing.version, newVersion: updated.version },
      ipAddress,
    });

    return updated;
  },

  async adminDeactivateRule(actor: AuthenticatedUser, ruleId: string, ipAddress?: string | null) {
    const adminClient = getSupabaseAdminClient();
    const updated = await taxRepository.updateRule(adminClient, ruleId, { is_active: false });

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'tax_rule.deactivate',
      entityType: 'tax_rule',
      entityId: ruleId,
      details: { ruleName: updated.rule_name },
      ipAddress,
    });

    return updated;
  },

  async adminActivateRule(actor: AuthenticatedUser, ruleId: string, ipAddress?: string | null) {
    const adminClient = getSupabaseAdminClient();
    const updated = await taxRepository.updateRule(adminClient, ruleId, { is_active: true });

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'tax_rule.activate',
      entityType: 'tax_rule',
      entityId: ruleId,
      details: { ruleName: updated.rule_name },
      ipAddress,
    });

    return updated;
  },

  async adminPreviewAssessment(input: {
    propertyId: string;
    financialYear: string;
    taxRuleId?: string;
    applyRebate: boolean;
    applyPenalty: boolean;
  }) {
    const adminClient = getSupabaseAdminClient();
    const property = await propertyRepository.findById(adminClient, input.propertyId);
    if (!property || property.is_archived) {
      throw new NotFoundError('Property not found');
    }
    if (property.verification_status !== 'approved') {
      throw new BadRequestError(
        'Assessments can only be previewed for approved properties',
        'PROPERTY_NOT_APPROVED',
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    const rule = input.taxRuleId
      ? await taxRepository.findRuleById(adminClient, input.taxRuleId)
      : await taxRepository.findEffectiveRule(adminClient, {
          wardId: property.ward_id,
          propertyType: property.property_type,
          usageCategory: property.usage_category,
          onDate: today,
        });

    if (!rule || !rule.is_active) {
      throw new ValidationError(
        'No active tax rule is configured for this property type, usage category, and ward',
      );
    }

    const calculation = calculateAssessmentAmounts(property, rule, {
      applyRebate: input.applyRebate,
      applyPenalty: input.applyPenalty,
    });

    const dueDate = new Date(Date.now() + rule.due_date_days * 86_400_000)
      .toISOString()
      .slice(0, 10);

    return {
      property,
      rule,
      financialYear: input.financialYear,
      dueDate,
      calculation,
    };
  },

  async adminGenerateAssessment(
    actor: AuthenticatedUser,
    input: {
      propertyId: string;
      financialYear: string;
      taxRuleId?: string;
      applyRebate: boolean;
      applyPenalty: boolean;
      authorizeDuplicate: boolean;
    },
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    const property = await propertyRepository.findById(adminClient, input.propertyId);

    if (!property || property.is_archived) {
      throw new NotFoundError('Property not found');
    }
    if (property.verification_status !== 'approved') {
      throw new BadRequestError(
        'Assessments can only be generated for approved properties',
        'PROPERTY_NOT_APPROVED',
      );
    }

    if (!input.authorizeDuplicate) {
      const existing = await taxRepository.findActiveAssessmentForYear(
        adminClient,
        property.id,
        input.financialYear,
      );
      if (existing) {
        throw new ConflictError(
          `An active assessment already exists for property ${property.property_number} in financial year ${input.financialYear}`,
        );
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    const rule = input.taxRuleId
      ? await taxRepository.findRuleById(adminClient, input.taxRuleId)
      : await taxRepository.findEffectiveRule(adminClient, {
          wardId: property.ward_id,
          propertyType: property.property_type,
          usageCategory: property.usage_category,
          onDate: today,
        });

    if (!rule || !rule.is_active) {
      throw new ValidationError(
        'No active tax rule is configured for this property type, usage category, and ward',
      );
    }

    const calc = calculateAssessmentAmounts(property, rule, {
      applyRebate: input.applyRebate,
      applyPenalty: input.applyPenalty,
    });

    const dueDate = new Date(Date.now() + rule.due_date_days * 86_400_000)
      .toISOString()
      .slice(0, 10);

    const assessmentNumber = `ASSESS-${input.financialYear.slice(0, 4)}-${randomUUID().slice(0, 8).toUpperCase()}`;

    const result = await taxRepository.createAssessmentWithItems(
      adminClient,
      {
        assessment_number: assessmentNumber,
        property_id: property.id,
        owner_id: property.owner_id,
        tax_rule_id: rule.id,
        rule_version: rule.version,
        financial_year: input.financialYear,
        calculation_inputs: calc.calculationInputs,
        rule_snapshot: rule as unknown as Record<string, unknown>,
        taxable_value: calc.taxableValue,
        base_tax: calc.baseTax,
        rebate_amount: calc.rebateAmount,
        penalty_amount: calc.penaltyAmount,
        total_payable: calc.totalPayable,
        amount_paid: 0,
        outstanding_amount: calc.totalPayable,
        due_date: dueDate,
        status: calc.totalPayable === 0 ? 'paid' : 'unpaid',
        issued_by: actor.id,
      },
      calc.items,
    );
    invalidateAnalyticsCache();

    await Promise.all([
      auditRepository.record(adminClient, {
        actorId: actor.id,
        action: 'assessment.generate',
        entityType: 'tax_assessment',
        entityId: result.assessment.id,
        details: {
          assessmentNumber,
          propertyId: property.id,
          financialYear: input.financialYear,
          totalPayable: calc.totalPayable,
        },
        ipAddress,
      }),
      communicationService.dispatchEvent({
        userId: property.owner_id,
        category: 'assessment',
        type: 'assessment_issued',
        title: 'New Tax Assessment Issued',
        message: `Assessment ${assessmentNumber} for FY ${input.financialYear} (Total: INR ${calc.totalPayable.toFixed(2)}, Due: ${dueDate}).`,
        entityType: 'tax_assessment',
        entityId: result.assessment.id,
        templateName: 'tax_assessment',
        templateData: {
          propertyNumber: property.property_number,
          assessmentNumber,
          assessmentId: result.assessment.id,
          financialYear: input.financialYear,
          amount: `INR ${calc.totalPayable.toFixed(2)}`,
          dueDate,
        },
        dedupeKey: `assess:${result.assessment.id}`,
      }),
    ]);

    return result;
  },

  async listCitizenAssessments(
    _userClient: SupabaseClient,
    actor: AuthenticatedUser,
    params: { page: number; limit: number },
  ) {
    // Authentication is already enforced by the route. Keep the owner filter
    // in the repository query while using the server client for this read so
    // missing PostgREST grants cannot surface as a generic 500 error.
    return taxRepository.listAssessmentsForOwner(getSupabaseAdminClient(), actor.id, params);
  },

  async getAssessmentDetails(
    _client: SupabaseClient,
    actor: AuthenticatedUser,
    assessmentId: string,
  ) {
    const result = await taxRepository.findAssessmentById(getSupabaseAdminClient(), assessmentId);
    if (!result) throw new NotFoundError('Tax assessment not found');

    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isAdmin && result.assessment.owner_id !== actor.id) {
      throw new ForbiddenError('You are not authorized to access this tax assessment');
    }
    return result;
  },

  async adminListAssessments(params: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    financialYear?: string;
  }) {
    const adminClient = getSupabaseAdminClient();
    return taxRepository.listAllAssessments(adminClient, params);
  },

  async adminGetAssessment(assessmentId: string) {
    const adminClient = getSupabaseAdminClient();
    const result = await taxRepository.findAssessmentById(adminClient, assessmentId);
    if (!result) throw new NotFoundError('Tax assessment not found');
    return result;
  },
};
