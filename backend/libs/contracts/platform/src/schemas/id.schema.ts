import { z } from 'zod';

/**
 * UUIDv7 identifier in lower case. Every platform identifier uses this scheme; rejecting upper case at the edge gives
 * a tenant id one spelling for the shard router, the fence and row security.
 */
export const IdSchema = z
  .stringFormat(
    'uuid',
    /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  )
  .describe('UUIDv7 identifier in lower case.') satisfies z.ZodType<string>;
