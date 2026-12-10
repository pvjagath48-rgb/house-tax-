import type { PaginationMeta, Receipt } from '../types/portal';
import { apiDownloadBlob, apiRequest } from './api';

export const receiptService = {
  async list(page = 1, limit = 50, signal?: AbortSignal) {
    const res = await apiRequest<Receipt[], PaginationMeta>(
      `/receipts?page=${page}&limit=${limit}`,
      { signal },
    );
    return { items: res.data, meta: res.meta };
  },

  async getById(id: string, signal?: AbortSignal): Promise<Receipt> {
    const res = await apiRequest<{ receipt: Receipt }>(`/receipts/${id}`, { signal });
    return res.data.receipt;
  },

  async downloadPdf(id: string, receiptNumber: string): Promise<void> {
    const blob = await apiDownloadBlob(`/receipts/${id}/download`);
    const url = window.URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = `NIVARA-${receiptNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      window.URL.revokeObjectURL(url);
    }
  },
};
