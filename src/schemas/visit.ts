import { z } from 'zod';

// Outcome options and length limits are still open product decisions.
export const visitInputSchema = z.object({
  shopName: z.string().trim().min(1, 'Enter a shop name.'),
  outcome: z.string().trim().min(1, 'Enter an outcome.'),
  note: z.string(),
});
