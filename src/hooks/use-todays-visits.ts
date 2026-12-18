import type { Visit } from '@/types/visit';

// Contract only. Subscribe to committed changes and reload through VisitService.
export type UseTodaysVisits = () => {
  visits: readonly Visit[];
  loading: boolean;
  error: Error | null;
  retryFailed: (id: string) => Promise<void>;
};
