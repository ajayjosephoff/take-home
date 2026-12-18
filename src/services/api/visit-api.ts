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

// The fake server keeps accepted IDs for the lifetime of this instance.
export function createMockApi({
  latencyMs = 700,
  failureFor = () => null,
}: Partial<MockApiOptions> = {}): VisitApi {
  const accepted = new Set<string>();
  const attempts = new Map<string, number>();
  return {
    async submit({ id }) {
      if (latencyMs) await new Promise(resolve => setTimeout(resolve, latencyMs));
      if (accepted.has(id)) return { ok: true };
      const attempt = (attempts.get(id) ?? 0) + 1;
      attempts.set(id, attempt);
      const kind = failureFor(id, attempt);
      if (kind) return { ok: false, kind, message: `Simulated ${kind} failure` };
      accepted.add(id);
      attempts.delete(id);
      return { ok: true };
    },
  };
}
