import type { VisitRepository } from '@/database/repositories/visit-repository';
import { visitInputSchema } from '@/schemas/visit';
import type { Visit, VisitInput } from '@/types/visit';
import { localDayBounds } from '@/utils/local-day';

export interface VisitService {
  save(input: VisitInput): Promise<Visit>;
  listToday(): Promise<Visit[]>;
}

export function createVisitService(
  repository: Pick<VisitRepository, 'insert' | 'listCreatedBetween'>,
  generateId: () => string,
  now = Date.now,
): VisitService {
  return {
    async save(input) {
      const fields = visitInputSchema.parse(input);
      const timestamp = now();
      const visit: Visit = {
        ...fields,
        id: generateId(),
        createdAt: timestamp,
        updatedAt: timestamp,
        syncStatus: 'pending',
        retryCount: 0,
        lastSyncAttemptAt: null,
        nextRetryAt: null,
        syncedAt: null,
        lastSyncError: null,
      };
      await repository.insert(visit);
      return visit;
    },
    listToday() {
      const { startInclusive, endExclusive } = localDayBounds(new Date(now()));
      return repository.listCreatedBetween(startInclusive, endExclusive);
    },
  };
}
