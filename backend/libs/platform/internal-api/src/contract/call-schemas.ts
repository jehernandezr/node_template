import type { z } from 'zod';

/** Input and output schemas of a call. */
export interface CallSchemas {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
}
