import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { documentRepository } from '../repositories/document.repository.js';
import { propertyRepository } from '../repositories/property.repository.js';
import type { AuthenticatedUser, DocumentType } from '../types/domain.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { getSafeExtension, hasValidMagicBytes } from '../utils/upload.js';

const STORAGE_BUCKET = 'property-documents';

export const documentService = {
  async uploadDocument(
    _client: SupabaseClient,
    actor: AuthenticatedUser,
    propertyId: string,
    documentType: DocumentType,
    file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestError('A document file is required', 'MISSING_FILE');
    }

    const adminClient = getSupabaseAdminClient();
    const property = await propertyRepository.findById(adminClient, propertyId);
    if (!property || property.is_archived) {
      throw new NotFoundError('Property not found');
    }
    if (property.owner_id !== actor.id && actor.role === 'citizen') {
      throw new ForbiddenError('You can only upload documents to your own property');
    }

    const ext = getSafeExtension(file.originalname, file.mimetype);
    if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestError(
        'File signature does not match the declared MIME type',
        'INVALID_FILE_SIGNATURE',
      );
    }

    const storagePath = `properties/${propertyId}/${randomUUID()}${ext}`;

    const { error: uploadError } = await adminClient.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (uploadError) {
      throw new BadRequestError(
        'Failed to upload document to private storage',
        'STORAGE_UPLOAD_FAILED',
      );
    }

    return documentRepository.create(adminClient, {
      property_id: propertyId,
      uploaded_by: actor.id,
      document_type: documentType,
      original_filename: file.originalname,
      storage_path: storagePath,
      mime_type: file.mimetype,
      file_size_bytes: file.size,
    });
  },

  async getSignedDocumentAccess(actor: AuthenticatedUser, documentId: string) {
    const adminClient = getSupabaseAdminClient();
    const doc = await documentRepository.findById(adminClient, documentId);
    if (!doc) throw new NotFoundError('Document not found');

    const property = await propertyRepository.findById(adminClient, doc.property_id);
    if (!property) throw new NotFoundError('Associated property not found');

    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isAdmin && property.owner_id !== actor.id) {
      throw new ForbiddenError('You are not authorized to access this document');
    }

    const { data, error } = await adminClient.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(doc.storage_path, env.SIGNED_URL_TTL_SECONDS);

    if (error || !data?.signedUrl) {
      throw new BadRequestError('Failed to generate signed document URL', 'SIGNED_URL_FAILED');
    }

    return {
      document: doc,
      signedUrl: data.signedUrl,
      expiresInSeconds: env.SIGNED_URL_TTL_SECONDS,
    };
  },

  async deleteDocument(actor: AuthenticatedUser, documentId: string): Promise<void> {
    const adminClient = getSupabaseAdminClient();
    const doc = await documentRepository.findById(adminClient, documentId);
    if (!doc) throw new NotFoundError('Document not found');

    const property = await propertyRepository.findById(adminClient, doc.property_id);
    if (!property) throw new NotFoundError('Associated property not found');

    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isAdmin && property.owner_id !== actor.id) {
      throw new ForbiddenError('You are not authorized to delete this document');
    }

    await adminClient.storage.from(STORAGE_BUCKET).remove([doc.storage_path]);
    await documentRepository.deleteById(adminClient, documentId);
  },
};
