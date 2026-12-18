import type { VisitRepository } from '@/database/repositories/visit-repository';
import { visitInputSchema } from '@/schemas/visit';
import type { Visit, VisitInput } from '@/types/visit';
import { localDayBounds } from '@/utils/local-day';

export interface PhotoStorage {
  persist(uri: string, id: string): Promise<string>;
  remove(name: string): void;
}

export interface VisitService {
  save(input: VisitInput, photoUri?: string): Promise<Visit>;
  listToday(): Promise<Visit[]>;
}

export function createVisitService(
  repository: Pick<VisitRepository, 'insert' | 'listCreatedBetween'>,
  generateId: () => string,
  now = Date.now,
  photos?: PhotoStorage,
): VisitService {
  return {
    async save(input, photoUri) {
      const fields = visitInputSchema.parse(input);
      const timestamp = now();
      const id = generateId();
      if (photoUri && !photos) throw new Error('Photo storage unavailable');
      const photoName = photoUri && photos ? await photos.persist(photoUri, id) : null;
      const visit: Visit = {
        ...fields,
        id,
        photoName,
        createdAt: timestamp,
        updatedAt: timestamp,
        syncStatus: 'pending',
        retryCount: 0,
        lastSyncAttemptAt: null,
        nextRetryAt: null,
        syncedAt: null,
        lastSyncError: null,
      };
      try {
        await repository.insert(visit);
      } catch (error) {
        if (photoName) photos?.remove(photoName);
        throw error;
      }
      return visit;
    },
    listToday() {
      const { startInclusive, endExclusive } = localDayBounds(new Date(now()));
      return repository.listCreatedBetween(startInclusive, endExclusive);
    },
  };
}
