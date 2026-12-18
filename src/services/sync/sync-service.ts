import type { VisitRepository } from '@/database/repositories/visit-repository';
import type { VisitApi } from '@/services/api/visit-api';

export type SyncDependencies = {
  repository: VisitRepository;
  api: VisitApi;
  now: () => number;
  schedule: (delayMs: number, callback: () => void) => () => void;
};

export interface SyncService {
  start(): Promise<void>;
  requestSync(): Promise<void>;
  retryFailed(id: string): Promise<void>;
  stop(): void;
}
