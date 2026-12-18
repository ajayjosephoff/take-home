import type { Visit } from '@/types/visit';

export type VisitPayload = Pick<Visit, 'id' | 'shopName' | 'outcome' | 'note' | 'createdAt' | 'updatedAt'>;
export type FailureKind = 'transient' | 'permanent';

export interface VisitApi {
  // Replaying an accepted id must return success without inserting a duplicate.
  submit(visit: VisitPayload): Promise<{ ok: true } | { ok: false; kind: FailureKind; message: string }>;
}

export type MockApiOptions = {
  latencyMs: number;
  failureFor: (id: string, attempt: number) => FailureKind | null;
};
