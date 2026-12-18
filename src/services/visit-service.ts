import type { Visit, VisitInput } from '@/types/visit';

export interface VisitService {
  // Validate, assign a UUID once, insert pending, then signal sync without awaiting it.
  save(input: VisitInput): Promise<Visit>;
  listToday(): Promise<Visit[]>;
}
