import { z } from 'zod';
import { InternalApiAuthKind } from './internal-api-auth-kind.enum.ts';

const CallersSchema = z.string().transform((raw) =>
  raw
    .split(',')
    .map((caller) => caller.trim())
    .filter((caller) => caller !== ''),
);

/**
 * Variables that choose how a service authenticates its incoming internal calls. With `INTERNAL_API_AUTH=iam`,
 * `INTERNAL_API_ROLE_PREFIX` is the name prefix of the caller roles and `INTERNAL_API_CALLERS` the comma-separated
 * services that may call this one.
 */
export const internalApiAuthConfigSchema = z.object({
  INTERNAL_API_AUTH: z
    .enum(InternalApiAuthKind)
    .default(InternalApiAuthKind.Hmac),
  INTERNAL_API_ROLE_PREFIX: z.string().min(1).optional(),
  INTERNAL_API_CALLERS: CallersSchema.default([]),
});

/** Validated configuration of the internal call authentication. */
export type InternalApiAuthSettings = z.output<
  typeof internalApiAuthConfigSchema
>;
