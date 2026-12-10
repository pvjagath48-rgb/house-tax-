import type { PaginationMeta, TaxAssessment, TaxAssessmentItem } from '../types/portal';
import { apiRequest } from './api';

export interface AssessmentDetailBundle {
  assessment: TaxAssessment;
  items: TaxAssessmentItem[];
}

export const assessmentService = {
  async list(page = 1, limit = 50, signal?: AbortSignal) {
    const res = await apiRequest<TaxAssessment[], PaginationMeta>(
      `/assessments?page=${page}&limit=${limit}`,
      { signal },
    );
    return { items: res.data, meta: res.meta };
  },

  async getById(id: string, signal?: AbortSignal): Promise<AssessmentDetailBundle> {
    const res = await apiRequest<AssessmentDetailBundle>(`/assessments/${id}`, { signal });
    return res.data;
  },
};
