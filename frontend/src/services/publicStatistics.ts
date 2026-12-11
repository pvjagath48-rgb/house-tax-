import { z } from 'zod';

export const publicStatisticsSchema = z.object({
  registeredProperties: z.number().int().nonnegative(),
  totalAssessments: z.number().int().nonnegative(),
  taxesCollected: z.number().nonnegative(),
  outstandingDues: z.number().nonnegative(),
  currency: z.string().default('INR'),
  updatedAt: z.string().optional(),
});

export type PublicStatistics = z.infer<typeof publicStatisticsSchema>;

export interface PublicStatisticsResult {
  data: PublicStatistics;
  source: 'live-api';
}

export class PublicStatisticsUnavailableError extends Error {
  public readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'PublicStatisticsUnavailableError';
    this.statusCode = statusCode;
  }
}

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  return (
    (configured && configured.trim()) ||
    (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api')
  );
}

export async function fetchPublicStatistics(signal?: AbortSignal): Promise<PublicStatisticsResult> {
  const endpoint = `${getApiBaseUrl().replace(/\/$/, '')}/public/statistics`;

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (!response.ok) {
      throw new PublicStatisticsUnavailableError(
        `Public statistics endpoint returned HTTP ${response.status}`,
        response.status,
      );
    }

    const json = (await response.json()) as { data?: unknown } & Record<string, unknown>;
    const payload = json && typeof json === 'object' && 'data' in json ? json.data : json;
    const parsed = publicStatisticsSchema.safeParse(payload);

    if (!parsed.success) {
      throw new PublicStatisticsUnavailableError('Received invalid statistics payload format');
    }

    return {
      data: parsed.data,
      source: 'live-api',
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    if (error instanceof PublicStatisticsUnavailableError) {
      throw error;
    }

    throw new PublicStatisticsUnavailableError('Unable to reach the municipal statistics service.');
  }
}
