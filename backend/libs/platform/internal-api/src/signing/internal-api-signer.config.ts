import { ConfigSection } from '@platform/config';
import { z } from 'zod';

/** Values of `INTERNAL_API_SIGNER`: how a service signs its internal RPCs. */
export enum InternalApiSignerKind {
  /** HMAC-SHA256 with a secret shared between services. */
  Hmac = 'hmac',
  /** AWS Signature V4 with the service role; the target verifies it with IAM. */
  SigV4 = 'sigv4',
}

/** Variable that chooses the signer of a service's internal RPCs. */
export const internalApiSignerConfigSchema = z.object({
  INTERNAL_API_SIGNER: z
    .enum(InternalApiSignerKind)
    .default(InternalApiSignerKind.Hmac),
});

/** Validated configuration of the internal RPC signer. */
export type InternalApiSignerSettings = z.infer<
  typeof internalApiSignerConfigSchema
>;

/** Configuration section of the internal RPC signer. */
export const InternalApiSignerConfig =
  new ConfigSection<InternalApiSignerSettings>(
    'internalApiSigner',
    internalApiSignerConfigSchema,
  );
