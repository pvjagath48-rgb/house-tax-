import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { profileRepository } from '../repositories/profile.repository.js';
import { propertyRepository } from '../repositories/property.repository.js';
import type {
  AuthenticatedUser,
  PropertyRecord,
  PropertyType,
  UsageCategory,
  VerificationStatus,
} from '../types/domain.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { invalidateAnalyticsCache } from './analytics.service.js';
import { communicationService } from './communication.service.js';

function assertPropertyAccess(property: PropertyRecord, actor: AuthenticatedUser): void {
  const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
  if (!isAdmin && property.owner_id !== actor.id) {
    throw new ForbiddenError('You are not authorized to access this property');
  }
}

export const propertyService = {
  async registerProperty(
    _userClient: SupabaseClient,
    actor: AuthenticatedUser,
    input: {
      propertyName?: string;
      wardId: string;
      addressLine: string;
      city: string;
      postalCode: string;
      propertyType: PropertyType;
      usageCategory: UsageCategory;
      builtUpAreaSqft: number;
      landAreaSqft: number;
      constructionYear: number;
      floors: number;
    },
  ): Promise<PropertyRecord> {
    const propertyNumber = `NIV-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const adminClient = getSupabaseAdminClient();

    const created = await propertyRepository.create(adminClient, {
      property_number: propertyNumber,
      property_name: input.propertyName ?? null,
      owner_id: actor.id,
      ward_id: input.wardId,
      address_line: input.addressLine,
      city: input.city,
      postal_code: input.postalCode,
      property_type: input.propertyType,
      usage_category: input.usageCategory,
      built_up_area_sqft: input.builtUpAreaSqft,
      land_area_sqft: input.landAreaSqft,
      construction_year: input.constructionYear,
      floors: input.floors,
    });
    invalidateAnalyticsCache();
    await communicationService.dispatchEvent({
      userId: actor.id,
      recipientEmail: actor.email,
      category: 'property',
      type: 'property_registered',
      title: 'Property Registered',
      message: `Property ${created.property_number} has been submitted and is pending administrative verification.`,
      entityType: 'property',
      entityId: created.id,
      templateName: 'property_registration',
      templateData: {
        citizenName: actor.profile.full_name,
        propertyNumber: created.property_number,
        propertyId: created.id,
      },
      dedupeKey: `prop_reg:${created.id}`,
    });

    // Notify active administrators of new submission awaiting verification
    const { data: admins } = await adminClient
      .from('profiles')
      .select('id, email, full_name, role, is_active')
      .eq('is_active', true);
    const adminList = (
      (admins ?? []) as Array<{
        id: string;
        email: string;
        full_name: string;
        role: string;
      }>
    ).filter((u) => u.role === 'admin' || u.role === 'super_admin');

    await Promise.all(
      adminList.map((adm) =>
        communicationService.dispatchEvent({
          userId: adm.id,
          recipientEmail: adm.email,
          category: 'property',
          type: 'property_submitted_admin',
          title: `New Property Verification Request (${created.property_number})`,
          message: `${actor.profile.full_name} submitted ${created.property_number} for verification.`,
          entityType: 'property',
          entityId: created.id,
          templateName: 'property_registration',
          templateData: {
            citizenName: adm.full_name,
            propertyNumber: created.property_number,
            propertyId: created.id,
          },
          dedupeKey: `prop_sub_adm:${created.id}:${adm.id}`,
          sendEmail: false,
        }),
      ),
    );

    return created;
  },

  async listCitizenProperties(
    _userClient: SupabaseClient,
    actor: AuthenticatedUser,
    params: { page: number; limit: number },
  ) {
    return propertyRepository.listByOwner(getSupabaseAdminClient(), actor.id, params);
  },

  async getPropertyDetails(
    _userClient: SupabaseClient,
    actor: AuthenticatedUser,
    propertyId: string,
  ): Promise<PropertyRecord> {
    const property = await propertyRepository.findById(getSupabaseAdminClient(), propertyId);
    if (!property || property.is_archived) {
      throw new NotFoundError('Property not found');
    }
    assertPropertyAccess(property, actor);
    return property;
  },

  async updateCitizenProperty(
    _userClient: SupabaseClient,
    actor: AuthenticatedUser,
    propertyId: string,
    input: {
      propertyName?: string | null;
      wardId?: string;
      addressLine?: string;
      city?: string;
      postalCode?: string;
      propertyType?: PropertyType;
      usageCategory?: UsageCategory;
      builtUpAreaSqft?: number;
      landAreaSqft?: number;
      constructionYear?: number;
      floors?: number;
    },
  ): Promise<PropertyRecord> {
    const adminClient = getSupabaseAdminClient();
    const existing = await this.getPropertyDetails(adminClient, actor, propertyId);

    if (existing.owner_id !== actor.id) {
      throw new ForbiddenError('Only the registered owner can update property details');
    }

    const patch: Partial<PropertyRecord> = {};
    if (input.propertyName !== undefined) patch.property_name = input.propertyName;
    if (input.wardId !== undefined) patch.ward_id = input.wardId;
    if (input.addressLine !== undefined) patch.address_line = input.addressLine;
    if (input.city !== undefined) patch.city = input.city;
    if (input.postalCode !== undefined) patch.postal_code = input.postalCode;
    if (input.propertyType !== undefined) patch.property_type = input.propertyType;
    if (input.usageCategory !== undefined) patch.usage_category = input.usageCategory;
    if (input.builtUpAreaSqft !== undefined) patch.built_up_area_sqft = input.builtUpAreaSqft;
    if (input.landAreaSqft !== undefined) patch.land_area_sqft = input.landAreaSqft;
    if (input.constructionYear !== undefined) patch.construction_year = input.constructionYear;
    if (input.floors !== undefined) patch.floors = input.floors;

    const criticalChanged =
      input.wardId !== undefined ||
      input.propertyType !== undefined ||
      input.usageCategory !== undefined ||
      input.builtUpAreaSqft !== undefined ||
      input.landAreaSqft !== undefined ||
      input.floors !== undefined;

    if (criticalChanged && existing.verification_status === 'approved') {
      patch.verification_status = 'pending';
      patch.verified_by = null;
      patch.verified_at = null;
    }

    const updated = await propertyRepository.updateById(adminClient, propertyId, patch);
    invalidateAnalyticsCache();
    return updated;
  },

  async archiveCitizenProperty(
    _userClient: SupabaseClient,
    actor: AuthenticatedUser,
    propertyId: string,
  ): Promise<{ archived: boolean; preservedFinancialHistory: boolean }> {
    const adminClient = getSupabaseAdminClient();
    const existing = await this.getPropertyDetails(adminClient, actor, propertyId);
    if (existing.owner_id !== actor.id) {
      throw new ForbiddenError('Only the property owner can archive this record');
    }

    const hasHistory = await propertyRepository.hasAssessments(adminClient, propertyId);
    await propertyRepository.updateById(adminClient, propertyId, { is_archived: true });
    invalidateAnalyticsCache();

    return {
      archived: true,
      preservedFinancialHistory: hasHistory,
    };
  },

  async listPropertyDocuments(
    _userClient: SupabaseClient,
    actor: AuthenticatedUser,
    propertyId: string,
  ) {
    const adminClient = getSupabaseAdminClient();
    await this.getPropertyDetails(adminClient, actor, propertyId);
    return propertyRepository.listDocuments(adminClient, propertyId);
  },

  async adminListProperties(params: {
    page: number;
    limit: number;
    search?: string;
    wardId?: string;
    propertyType?: PropertyType;
    verificationStatus?: VerificationStatus;
  }) {
    const adminClient = getSupabaseAdminClient();
    return propertyRepository.listAdmin(adminClient, params);
  },

  async adminGetProperty(propertyId: string) {
    const adminClient = getSupabaseAdminClient();
    const property = await propertyRepository.findById(adminClient, propertyId);
    if (!property) throw new NotFoundError('Property not found');
    const [documents, owner, wardRes, assessmentsRes, logsRes] = await Promise.all([
      propertyRepository.listDocuments(adminClient, propertyId),
      profileRepository.findById(adminClient, property.owner_id),
      adminClient.from('wards').select('*').eq('id', property.ward_id).maybeSingle(),
      adminClient
        .from('tax_assessments')
        .select('*')
        .eq('property_id', propertyId)
        .order('created_at', { ascending: false }),
      adminClient
        .from('admin_activity_logs')
        .select('*')
        .eq('entity_id', propertyId)
        .order('created_at', { ascending: false }),
    ]);
    return {
      property,
      documents,
      owner,
      ward: wardRes.data ?? null,
      assessments: assessmentsRes.data ?? [],
      verificationLogs: logsRes.data ?? [],
    };
  },

  async adminApproveProperty(
    actor: AuthenticatedUser,
    propertyId: string,
    ipAddress?: string | null,
  ): Promise<PropertyRecord> {
    const adminClient = getSupabaseAdminClient();
    const existing = await propertyRepository.findById(adminClient, propertyId);
    if (!existing) throw new NotFoundError('Property not found');

    const updated = await propertyRepository.updateById(adminClient, propertyId, {
      verification_status: 'approved',
      rejection_reason: null,
      verified_by: actor.id,
      verified_at: new Date().toISOString(),
    });
    invalidateAnalyticsCache();

    await Promise.all([
      auditRepository.record(adminClient, {
        actorId: actor.id,
        action: 'property.approve',
        entityType: 'property',
        entityId: propertyId,
        details: { propertyNumber: existing.property_number },
        ipAddress,
      }),
      communicationService.dispatchEvent({
        userId: existing.owner_id,
        category: 'property',
        type: 'property_approved',
        title: 'Property Approved',
        message: `Your property ${existing.property_number} has been verified and approved.`,
        entityType: 'property',
        entityId: propertyId,
        templateName: 'property_approved',
        templateData: {
          propertyNumber: existing.property_number,
          propertyId,
        },
        dedupeKey: `prop_approve:${propertyId}:${updated.verified_at ?? ''}`,
      }),
    ]);

    return updated;
  },

  async adminRejectProperty(
    actor: AuthenticatedUser,
    propertyId: string,
    reason: string,
    ipAddress?: string | null,
  ): Promise<PropertyRecord> {
    const adminClient = getSupabaseAdminClient();
    const existing = await propertyRepository.findById(adminClient, propertyId);
    if (!existing) throw new NotFoundError('Property not found');

    const updated = await propertyRepository.updateById(adminClient, propertyId, {
      verification_status: 'rejected',
      rejection_reason: reason,
      verified_by: actor.id,
      verified_at: new Date().toISOString(),
    });
    invalidateAnalyticsCache();

    await Promise.all([
      auditRepository.record(adminClient, {
        actorId: actor.id,
        action: 'property.reject',
        entityType: 'property',
        entityId: propertyId,
        details: { propertyNumber: existing.property_number, reason },
        ipAddress,
      }),
      communicationService.dispatchEvent({
        userId: existing.owner_id,
        category: 'property',
        type: 'property_rejected',
        title: 'Property Verification Rejected',
        message: `Property ${existing.property_number} was rejected: ${reason}`,
        entityType: 'property',
        entityId: propertyId,
        templateName: 'property_rejected',
        templateData: {
          propertyNumber: existing.property_number,
          propertyId,
          reason,
        },
        dedupeKey: `prop_reject:${propertyId}:${updated.verified_at ?? ''}`,
      }),
    ]);

    return updated;
  },

  async adminListCitizens(params: {
    page: number;
    limit: number;
    search?: string;
    wardId?: string;
    isActive?: boolean;
  }) {
    const adminClient = getSupabaseAdminClient();
    return profileRepository.listCitizens(adminClient, params);
  },

  async adminGetCitizen(citizenId: string) {
    const adminClient = getSupabaseAdminClient();
    const citizen = await profileRepository.findById(adminClient, citizenId);
    if (!citizen) throw new NotFoundError('Citizen profile not found');

    const [propertiesRes, assessmentsRes, paymentsRes] = await Promise.all([
      propertyRepository.listByOwner(adminClient, citizenId, { page: 1, limit: 100 }),
      adminClient
        .from('tax_assessments')
        .select('*')
        .eq('owner_id', citizenId)
        .order('created_at', { ascending: false }),
      adminClient
        .from('payments')
        .select('*')
        .eq('citizen_id', citizenId)
        .order('created_at', { ascending: false }),
    ]);

    return {
      citizen,
      properties: propertiesRes.items,
      assessments: assessmentsRes.data ?? [],
      payments: paymentsRes.data ?? [],
    };
  },
};
