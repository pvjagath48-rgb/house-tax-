import type { SupabaseClient } from '@supabase/supabase-js';
import type { DocumentType, PropertyDocumentRecord } from '../types/domain.js';
import { mapDatabaseError } from '../utils/databaseError.js';

export const documentRepository = {
  async create(
    client: SupabaseClient,
    input: {
      property_id: string;
      uploaded_by: string;
      document_type: DocumentType;
      original_filename: string;
      storage_path: string;
      mime_type: string;
      file_size_bytes: number;
    },
  ): Promise<PropertyDocumentRecord> {
    const { data, error } = await client
      .from('property_documents')
      .insert({
        ...input,
        verification_status: 'pending',
      })
      .select('*')
      .single<PropertyDocumentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to save document metadata');
    return data;
  },

  async findById(client: SupabaseClient, id: string): Promise<PropertyDocumentRecord | null> {
    const { data, error } = await client
      .from('property_documents')
      .select('*')
      .eq('id', id)
      .maybeSingle<PropertyDocumentRecord>();

    if (error) throw mapDatabaseError(error, 'Failed to load document metadata');
    return data;
  },

  async deleteById(client: SupabaseClient, id: string): Promise<void> {
    const { error } = await client.from('property_documents').delete().eq('id', id);
    if (error) throw mapDatabaseError(error, 'Failed to delete document record');
  },
};
