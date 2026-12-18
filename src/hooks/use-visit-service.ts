import { createContext, useContext } from 'react';

import type { VisitService } from '@/services/visit-service';

export type VisitSession = VisitService & {
  retryFailed: (id: string) => Promise<void>;
  subscribe: (listener: () => void) => () => void;
};

export const VisitContext = createContext<VisitSession | null>(null);

export function useVisitService() {
  return useContext(VisitContext);
}
