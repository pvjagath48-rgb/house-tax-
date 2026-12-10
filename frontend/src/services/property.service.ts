import type {
  DocumentType,
  PaginationMeta,
  Property,
  PropertyDocument,
  PropertyType,
  UsageCategory,
} from '../types/portal';
import { apiRequest, getApiBaseUrl, getStoredSession, ApiError } from './api';

export interface RegisterPropertyInput {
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
}

export const propertyService = {
  async list(page = 1, limit = 50, signal?: AbortSignal) {
    const res = await apiRequest<Property[], PaginationMeta>(
      `/properties?page=${page}&limit=${limit}`,
      { signal },
    );
    return { items: res.data, meta: res.meta };
  },

  async getById(id: string, signal?: AbortSignal): Promise<Property> {
    const res = await apiRequest<{ property: Property }>(`/properties/${id}`, { signal });
    return res.data.property;
  },

  async register(input: RegisterPropertyInput): Promise<Property> {
    const res = await apiRequest<{ property: Property }>('/properties', {
      method: 'POST',
      body: input,
    });
    return res.data.property;
  },

  async update(id: string, input: Partial<RegisterPropertyInput>): Promise<Property> {
    const res = await apiRequest<{ property: Property }>(`/properties/${id}`, {
      method: 'PATCH',
      body: input,
    });
    return res.data.property;
  },

  async listDocuments(propertyId: string, signal?: AbortSignal): Promise<PropertyDocument[]> {
    const res = await apiRequest<PropertyDocument[]>(`/properties/${propertyId}/documents`, {
      signal,
    });
    return res.data;
  },

  uploadDocumentWithProgress(
    propertyId: string,
    file: File,
    documentType: DocumentType,
    onProgress?: (percent: number) => void,
  ): Promise<PropertyDocument> {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);
      form.append('documentType', documentType);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${getApiBaseUrl()}/properties/${propertyId}/documents`);
      const session = getStoredSession();
      if (session?.accessToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${session.accessToken}`);
      }

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText || '{}') as {
            success?: boolean;
            message?: string;
            code?: string;
            data?: { document: PropertyDocument };
          };
          if (xhr.status >= 200 && xhr.status < 300 && json.success && json.data?.document) {
            onProgress?.(100);
            resolve(json.data.document);
          } else {
            reject(
              new ApiError(
                json.message ?? 'Document upload failed',
                xhr.status,
                json.code ?? 'UPLOAD_FAILED',
              ),
            );
          }
        } catch {
          reject(new ApiError('Unexpected upload response', xhr.status, 'UPLOAD_FAILED'));
        }
      };

      xhr.onerror = () => {
        reject(new ApiError('Network error during document upload', 0, 'NETWORK_ERROR'));
      };

      xhr.send(form);
    });
  },

  async getSignedDocumentUrl(
    documentId: string,
  ): Promise<{ signedUrl: string; expiresInSeconds: number }> {
    const res = await apiRequest<{ signedUrl: string; expiresInSeconds: number }>(
      `/documents/${documentId}`,
    );
    return res.data;
  },
};
