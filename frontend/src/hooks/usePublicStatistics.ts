import { useQuery } from '@tanstack/react-query';
import { fetchPublicStatistics } from '../services/publicStatistics';

export function usePublicStatistics() {
  return useQuery({
    queryKey: ['public-statistics'],
    queryFn: ({ signal }) => fetchPublicStatistics(signal),
    retry: false,
    staleTime: 60_000,
  });
}
