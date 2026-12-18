import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

import type { Visit } from '@/types/visit';
import { localDayBounds } from '@/utils/local-day';
import { useVisitService } from './use-visit-service';

export function useTodaysVisits() {
  const service = useVisitService();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!service) return;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout>;

    function reload() {
      if (!service) return;
      const request = ++generation;
      clearTimeout(timer);
      const now = new Date();
      timer = setTimeout(reload, localDayBounds(now).endExclusive - now.getTime());
      service.listToday().then(
        rows => {
          if (request !== generation) return;
          setVisits(rows);
          setError(false);
          setLoading(false);
        },
        () => {
          if (request !== generation) return;
          setError(true);
          setLoading(false);
        },
      );
    }

    reload();
    const unsubscribe = service.subscribe(reload);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') reload();
    });
    return () => {
      generation++;
      clearTimeout(timer);
      listener.remove();
      unsubscribe();
    };
  }, [service]));

  return { visits, loading, error, available: !!service, retryFailed: service?.retryFailed };
}
