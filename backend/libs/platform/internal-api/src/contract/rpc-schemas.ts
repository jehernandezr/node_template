import type { z } from 'zod';

/** Input and output schemas of an RPC. */
export interface RpcSchemas {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
}
