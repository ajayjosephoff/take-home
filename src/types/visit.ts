import type { z } from 'zod';

import type { visitInputSchema } from '@/schemas/visit';

export type VisitInput = z.infer<typeof visitInputSchema>;
export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

// Timestamps are Unix milliseconds. Null means absent or not yet recorded.
export type Visit = VisitInput & {
  id: string;
  photoName: string | null;
  createdAt: number;
  updatedAt: number;
  syncStatus: SyncStatus;
  retryCount: number;
  lastSyncAttemptAt: number | null;
  nextRetryAt: number | null;
  syncedAt: number | null;
  lastSyncError: string | null;
};
