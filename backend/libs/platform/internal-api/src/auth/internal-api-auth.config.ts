import { z } from 'zod';

/** Values of `INTERNAL_API_AUTH`: how a service authenticates the internal RPCs it receives. */
export enum InternalApiAuthKind {
  /** HMAC-SHA256 with the secret shared between services, outside AWS. */
  Hmac = 'hmac',
  /** The caller role VPC Lattice verified with IAM and passed in `x-amzn-lattice-identity`. */
  Iam = 'iam',
}

const CallersSchema = z.string().transform((raw) =>
  raw
    .split(',')
    .map((caller) => caller.trim())
    .filter((caller) => caller !== ''),
);

/**
 * Variables that choose how a service authenticates its incoming internal RPCs. With `INTERNAL_API_AUTH=iam`,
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

/** Validated configuration of the internal RPC authentication. */
export type InternalApiAuthSettings = z.output<
  typeof internalApiAuthConfigSchema
>;
