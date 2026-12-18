import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { randomUUID } from 'expo-crypto';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useMemo, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { createVisitRepository } from '@/database/repositories/visit-repository';
import { VisitContext, type VisitSession } from '@/hooks/use-visit-service';
import { createMockApi } from '@/services/api/visit-api';
import { photoStorage } from '@/services/photo-storage';
import { createSyncService } from '@/services/sync/sync-service';
import { createVisitService } from '@/services/visit-service';

function createRuntime(db: SQLiteDatabase) {
  const repository = createVisitRepository(db);
  const visits = createVisitService(repository, randomUUID, Date.now, photoStorage);
  const listeners = new Set<() => void>();
  let connected = false;
  let foreground = AppState.currentState !== 'background';
  const sync = createSyncService({
    repository,
    api: createMockApi(),
    now: Date.now,
    online: () => connected && foreground,
    changed: () => listeners.forEach(listener => listener()),
    schedule(delay, callback) {
      const timer = setTimeout(callback, delay);
      return () => clearTimeout(timer);
    },
  });
  const request = () => { void sync.requestSync().catch(console.error); };
  const session: VisitSession = {
    ...visits,
    async save(input, photoUri) {
      const saved = await visits.save(input, photoUri);
      request();
      return saved;
    },
    retryFailed: sync.retryFailed,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
  function mount() {
    void sync.start().catch(console.error);
    function update(state: NetInfoState) {
      connected = state.isConnected === true && state.isInternetReachable !== false;
      request();
    }
    const unsubscribe = NetInfo.addEventListener(update);
    const subscription = AppState.addEventListener('change', state => {
      foreground = state === 'active';
      if (foreground) {
        connected = false;
        void NetInfo.refresh().then(update).catch(console.error);
      }
      request();
    });
    return () => {
      unsubscribe();
      subscription.remove();
      sync.stop();
    };
  }
  return { mount, session };
}

export function SyncProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const runtime = useMemo(() => createRuntime(db), [db]);
  useEffect(() => runtime.mount(), [runtime]);
  return <VisitContext.Provider value={runtime.session}>{children}</VisitContext.Provider>;
}
