import type { VisitRepository } from '@/database/repositories/visit-repository';
import type { VisitApi } from '@/services/api/visit-api';

export type SyncDependencies = {
  repository: VisitRepository;
  api: VisitApi;
  now: () => number;
  online: () => boolean;
  changed: () => void;
  schedule: (delayMs: number, callback: () => void) => () => void;
};

export interface SyncService {
  start(): Promise<void>;
  requestSync(): Promise<void>;
  retryFailed(id: string): Promise<void>;
  stop(): void;
}

const retryDelays = [2000, 4000, 8000, 16000, 30000];

export function createSyncService({
  repository, api, now, schedule, online, changed,
}: SyncDependencies): SyncService {
  let active = false;
  let recover = true;
  let requested = false;
  let flight: Promise<void> | undefined;
  let cancel: (() => void) | undefined;

  async function drain() {
    try {
      if (recover) {
        await repository.recoverInterrupted();
        recover = false;
        changed();
      }
      while (active && requested && online()) {
        requested = false;
        while (active && online()) {
          const visit = await repository.claimNextDue(now());
          if (!visit) break;
          changed();
          const { id, shopName, outcome, note, createdAt, updatedAt } = visit;
          const result = await api.submit({ id, shopName, outcome, note, createdAt, updatedAt })
            .catch(() => ({ ok: false, kind: 'transient', message: 'Request failed' } as const));

          if (result.ok) {
            await repository.finishAttempt({
              ...visit, syncStatus: 'synced', syncedAt: now(), lastSyncError: null,
            });
          } else {
            const delay = retryDelays[visit.retryCount];
            const retry = result.kind === 'transient' && delay !== undefined;
            await repository.finishAttempt({
              ...visit, syncStatus: retry ? 'pending' : 'failed',
              retryCount: visit.retryCount + Number(retry),
              nextRetryAt: retry ? now() + delay : null,
              lastSyncError: result.message,
            });
          }
          changed();
        }
        const due = await repository.nextDueAt();
        if (active && online() && !requested && due !== null) {
          cancel = schedule(Math.max(0, due - now()), () => {
            void requestSync().catch(console.error);
          });
        }
      }
    } catch (error) {
      recover = true;
      throw error;
    } finally {
      flight = undefined;
    }
  }

  function requestSync() {
    cancel?.();
    cancel = undefined;
    if (!active) return Promise.resolve();
    requested = true;
    flight ??= Promise.resolve().then(drain);
    return flight;
  }

  return {
    start() {
      active = true;
      return requestSync();
    },
    requestSync,
    async retryFailed(id) {
      await repository.requeueFailed(id);
      changed();
      await requestSync();
    },
    stop() {
      active = false;
      cancel?.();
    },
  };
}
